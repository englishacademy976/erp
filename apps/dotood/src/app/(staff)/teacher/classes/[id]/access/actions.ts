"use server";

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
const name = (message: string) => z.string({ error: message }).min(1, message).max(80);
const studentSchema = z.object({ last_name: name("Овог оруулна уу."), first_name: name("Нэр оруулна уу."), email });

/** Enough for a teacher's every class on the first day of term. */
const allowed = (me: CurrentUser) => underLimit("invite", me.id, 150, 3600);
/** The account exists but its role has not reached the sign-in yet: saving the same Gmail again completes it. */
const UNFINISHED = { error: "Сурагч бүртгэгдсэн ч эрх бүрэн нээгдсэнгүй. Жагсаалтаас «Солих» дарж ижил Gmail-ийг дахин хадгална уу." };
const TOO_MANY = { error: "Нэг цагт хэт олон сурагч бүртгэлээ. Түр хүлээнэ үү." };

/** Adds a new student to the class, with the Gmail they sign in with. */
export async function addClassStudent(groupId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(["teacher"]);
  const parsed = studentSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  if (!(await allowed(me))) return TOO_MANY;
  const { last_name, first_name, email } = parsed.data;

  // Reading the list first refuses a class that is not theirs before any account exists.
  const supabase = await createClient();
  const list = await supabase.rpc("class_access", { p_group: groupId });
  if (list.error) return failed(list.error);

  const account = await createPortalAccount(me, ROUTE, email, `${last_name} ${first_name}`);
  if ("error" in account) return account;
  const registered = await supabase.rpc("register_class_student", {
    p_group: groupId,
    p_last_name: last_name,
    p_first_name: first_name,
    p_user: account.userId,
  });
  if (registered.error) {
    await createAdminClient().auth.admin.deleteUser(account.userId);
    if (registered.error.code === "23514") return { error: "Анги дүүрсэн байна. Суудал нэмүүлэх бол сургалтын албанд хэлнэ үү." };
    if (registered.error.code === "23505") return { error: "Ийм нэртэй сурагч ангид байна. Доорх жагсаалтаас Gmail-ийг нь оруулна уу." };
    return failed(registered.error);
  }
  const finished = await finishPortalAccount(account.userId);
  refresh();
  if (finished.error) return UNFINISHED;
  return { ok: true, message: `${first_name} одоо ${email} хаягаараа нэвтэрч болно.` };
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
      fullName: `${student.last_name} ${student.first_name}`,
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
