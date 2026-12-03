"use server";

import { createAdminClient } from "@eam/server/admin";
import { logAuditEvent } from "@eam/server/audit";
import { reportError } from "@eam/server/errors";
import { clientIp, underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { redirect } from "next/navigation";
import { z } from "zod";
import { newPassword } from "@/lib/password";

export type SignUpState = { error?: string; group?: string; phone?: string; email?: string };

// Class codes are Latin, but a Mongolian keyboard offers letters that look the same.
const LOOKALIKES: Record<string, string> = { А: "A", В: "B", С: "C", Е: "E", Н: "H", К: "K", М: "M", О: "O", Р: "P", Т: "T", Х: "X" };
const classCode = (value: string) =>
  value
    .toUpperCase()
    .replace(/\s/g, "")
    .replace(/[‐-―]/g, "-")
    .replace(/[АВСЕНКМОРТХ]/g, (c) => LOOKALIKES[c]!);

/** "+976 9911-2233" as the office stores it: 99112233. */
const localPhone = (value: string) => value.replace(/\D/g, "").replace(/^976(?=\d{8}$)/, "");

const schema = z.object({
  group: z.string().transform(classCode).pipe(z.string().min(1, "Ангийн кодоо оруулна уу.").max(40)),
  phone: z
    .string()
    .transform(localPhone)
    .pipe(z.string().regex(/^\d{8}$/, "Утасны дугаар 8 оронтой байна.")),
  email: z.string().trim().toLowerCase().pipe(z.email("Имэйл хаягаа зөв оруулна уу.").max(200)),
  password: newPassword,
});

/**
 * Makes an account for a student who is in a classroom group now. The proof is the class code, which the teacher gives in
 * class, together with the phone number the office has for that student; nobody else can sign up. Supabase's own public
 * sign-up stays off: the account is created here with the service role, only after both match one student without an account.
 */
export async function signUp(_prev: SignUpState, fd: FormData): Promise<SignUpState> {
  const typed = { group: String(fd.get("group") ?? ""), phone: String(fd.get("phone") ?? ""), email: String(fd.get("email") ?? "") };
  const fail = (error: string): SignUpState => ({ error, ...typed });
  const parsed = schema.safeParse({ ...typed, password: fd.get("password") });
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Мэдээллээ шалгана уу.");
  const { group, phone, email, password } = parsed.data;

  // A whole class may sign up from one Wi-Fi address, so the tight limits are per phone and per class.
  const limits = await Promise.all([
    underLimit("invite", `sign-up|ip|${await clientIp()}`, 60, 900),
    underLimit("invite", `sign-up|phone|${phone}`, 6, 3600),
    underLimit("invite", `sign-up|class|${group}`, 80, 3600),
  ]);
  if (limits.includes(false)) return fail("Хэт олон удаа оролдлоо. Нэг цагийн дараа дахин оролдоно уу.");

  const admin = createAdminClient();
  const problem = async (what: string, message?: string) => {
    await reportError({ app: "portal", kind: "action", route: "/sign-up", message: `sign-up ${what}: ${message ?? "unknown"}` });
    return fail("Бүртгэж чадсангүй. Дахин оролдоно уу.");
  };

  const found = await admin
    .from("enrollments")
    .select("students!inner(id, first_name, last_name, profile_id), groups!inner(id)")
    .eq("status", "active")
    .eq("students.phone", phone)
    .eq("groups.code", group)
    .in("groups.status", ["planned", "active"])
    .limit(2);
  if (found.error) return problem("lookup failed", found.error.message);
  const student = found.data.length === 1 ? found.data[0]!.students : null;
  if (!student) return fail("Ангийн код эсвэл утасны дугаар таарахгүй байна. Багшаасаа кодоо, сургалтын албанаас бүртгэлтэй дугаараа лавлана уу.");
  if (student.profile_id) return fail("Та аль хэдийн бүртгэлтэй байна. Нэвтрэх хэсгээр орно уу.");

  const created = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `${student.last_name} ${student.first_name}` },
    app_metadata: { role: "student", password_set: true },
  });
  if (created.error) {
    if (created.error.code === "email_exists") return fail("Энэ имэйл бүртгэлтэй байна. Өөр имэйл ашиглах эсвэл нэвтэрнэ үү.");
    if (created.error.code === "weak_password") return fail("Нууц үг хэт сул байна. Илүү урт нууц үг сонгоно уу.");
    return problem("createUser failed", created.error.message);
  }
  const userId = created.data.user.id;

  // Only while the student still has no account, so two sign-ups at once cannot both take it.
  const linked = await admin.from("students").update({ profile_id: userId }).eq("id", student.id).is("profile_id", null).select("id");
  if (linked.error || linked.data.length !== 1) {
    await admin.auth.admin.deleteUser(userId);
    return linked.error ? problem("link failed", linked.error.message) : fail("Та аль хэдийн бүртгэлтэй байна. Нэвтрэх хэсгээр орно уу.");
  }
  await logAuditEvent("portal", userId, "portal_signed_up", "students", student.id, { group });

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  redirect(error ? "/login" : "/");
}
