"use server";

import { fullName } from "@eam/db";
import { createAdminClient } from "@eam/server/admin";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole, type CurrentUser } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { createPortalAccount, finishPortalAccount, portalAccountFor } from "@/lib/portal-account";

// A class teacher lets the students of their own class in to the student site. public.class_access, register_class_student and
// link_portal_account all check in the database that the class is theirs.

const ROUTE = "/teacher/classes/[id]/access";
const email = z.email("Gmail хаягийг зөв оруулна уу.").max(200).toLowerCase();

/** Enough for a teacher's every class on the first day of term. */
const allowed = (me: CurrentUser) => underLimit("invite", me.id, 150, 3600);
/** The account exists but its role has not reached the sign-in yet: saving the same Gmail again completes it. */
const UNFINISHED = { error: "Сурагч бүртгэгдсэн ч эрх бүрэн нээгдсэнгүй. Жагсаалтаас «Солих» дарж ижил Gmail-ийг дахин хадгална уу." };
const TOO_MANY = { error: "Нэг цагт хэт олон сурагч бүртгэлээ. Түр хүлээнэ үү." };

/** `left`: the Gmails that could not be added, to correct and send again. */
export type AddStudentsState = ActionState & { left?: string };

const AT_ONCE = 5;

/**
 * Adds students to the class by Gmail alone, one or a whole class at a time. Each gives their own name, age and gender on their first
 * visit. One bad address does not hold up the rest.
 */
export async function addClassStudents(groupId: string, _: AddStudentsState, fd: FormData): Promise<AddStudentsState> {
  const me = await requireRole(["teacher"]);
  const typed = String(fd.get("emails") ?? "").slice(0, 8000);
  const emails = [
    ...new Set(
      typed
        .toLowerCase()
        .split(/[\s,;]+/)
        .filter(Boolean),
    ),
  ];
  if (!emails.length) return { error: "Сурагчийн Gmail хаягийг оруулна уу." };
  if (emails.length > 60) return { error: "Нэг удаад 60 хүртэл хаяг оруулна.", left: typed };

  // Reading the list first refuses a class that is not theirs before any account exists.
  const supabase = await createClient();
  const list = await supabase.rpc("class_access", { p_group: groupId });
  if (list.error) return failed(list.error);

  const problems: { address: string; reason: string }[] = [];
  for (let i = 0; i < emails.length; i += AT_ONCE) {
    const batch = emails.slice(i, i + AT_ONCE);
    const reasons = await Promise.all(batch.map((address) => addByGmail(me, groupId, address)));
    batch.forEach((address, j) => reasons[j] && problems.push({ address, reason: reasons[j] }));
  }
  refresh();
  const added = emails.length - problems.length;
  const message = added ? `${added} сурагч нэмлээ. Одоо Google-ээр нэвтэрч болно.` : undefined;
  if (!problems.length) return { ok: true, message };
  return { message, error: problems.map((p) => `${p.address}: ${p.reason}`).join("\n"), left: problems.map((p) => p.address).join("\n") };
}

/** One student: the account, then the record in the class. Returns why not, or null. */
async function addByGmail(me: CurrentUser, groupId: string, address: string): Promise<string | null> {
  if (!email.safeParse(address).success) return "хаяг буруу байна";
  if (!(await allowed(me))) return TOO_MANY.error;
  const account = await createPortalAccount(me, ROUTE, address, address);
  if ("error" in account) return account.error;
  const supabase = await createClient();
  const registered = await supabase.rpc("register_class_student", { p_group: groupId, p_user: account.userId });
  if (registered.error) {
    await createAdminClient().auth.admin.deleteUser(account.userId);
    if (registered.error.code === "23514") return "анги дүүрсэн, суудлыг сургалтын алба нэмнэ";
    return failed(registered.error).error ?? "бүртгэж чадсангүй";
  }
  const finished = await finishPortalAccount(account.userId);
  return finished.error ? UNFINISHED.error : null;
}

/** Gives a student already in the class access, or moves their access to another Gmail. */
export async function setClassStudentEmail(groupId: string, studentId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(["teacher"]);
  const parsed = z.object({ email }).safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await allowed(me))) return TOO_MANY;

  const supabase = await createClient();
  const list = await supabase.rpc("class_access", { p_group: groupId });
  if (list.error) return failed(list.error);
  const student = list.data.find((s) => s.student_id === studentId);
  if (!student) return { error: "Сурагч энэ ангид алга." };
  if (student.profile_id && !student.login_active) return { error: "Энэ сурагчийн эрхийг сургалтын алба хаасан байна." };

  const account = await portalAccountFor(
    me,
    ROUTE,
    {
      id: studentId,
      fullName: fullName(student),
      login: student.profile_id ? { profileId: student.profile_id, email: student.login_email } : null,
    },
    parsed.data.email,
  );
  if ("error" in account) return account;
  const linked = await supabase.rpc("link_portal_account", { p_user: account.userId, p_student: studentId });
  if (linked.error) {
    if (account.created) await createAdminClient().auth.admin.deleteUser(account.userId);
    return failed(linked.error);
  }
  const finished = await finishPortalAccount(account.userId);
  refresh();
  if (finished.error) return UNFINISHED;
  return { ok: true, message: `${student.first_name} одоо ${parsed.data.email} хаягаараа нэвтэрч болно.` };
}
