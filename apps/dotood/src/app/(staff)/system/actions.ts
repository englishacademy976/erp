"use server";

import { EMPLOYEE_ROLES, isPortalRole } from "@eam/core";
import { createAdminClient } from "@eam/server/admin";
import { logAuditEvent } from "@eam/server/audit";
import { reportError } from "@eam/server/errors";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";

const ENGINEER = ["engineer"] as const;
const BANNED = "876000h";

const accessSchema = z.object({
  email: z.email("Gmail хаягийг зөв оруулна уу.").max(200),
  full_name: z.string({ error: "Нэр оруулна уу." }).min(1, "Нэр оруулна уу.").max(120),
  role: z.enum(EMPLOYEE_ROLES, { error: "Эрх буруу байна." }),
  teacher_id: z.uuid().optional(),
});

/**
 * Lets a staff member in: from now on they can sign in with Google as this address. The Auth API only creates an inactive
 * account, with no password. The role is then granted with the engineer's own session, so the database guard decides and
 * the audit log records who did it.
 */
export async function giveAccess(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(ENGINEER);
  const parsed = accessSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const { email, full_name, role, teacher_id } = parsed.data;
  if (!(await underLimit("invite", me.id, 30, 3600))) return { error: "Нэг цагт хэт олон хүнд эрх олголоо. Түр хүлээнэ үү." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name } });
  if (error || !data.user) {
    if (error?.code === "email_exists") return { error: "Энэ Gmail аль хэдийн бүртгэлтэй. Жагсаалтаас олж эрхийг нь харна уу." };
    await reportError({
      app: "web",
      kind: "action",
      route: "/system/users",
      message: `createUser failed: ${error?.message}`,
      userId: me.id,
      userRole: me.role,
    });
    return { error: "Эрх олгож чадсангүй. Дахин оролдоно уу." };
  }
  const userId = data.user.id;

  const supabase = await createClient();
  const granted = await supabase.from("profiles").update({ role, is_active: true }).eq("id", userId).select("id");
  if (granted.error || !granted.data.length) {
    await admin.auth.admin.deleteUser(userId);
    return granted.error ? failed(granted.error) : { error: "Эрх олгож чадсангүй. Дахин оролдоно уу." };
  }
  // Mirror the role into the token for routing (the database ignores it after the first activation).
  await admin.auth.admin.updateUserById(userId, { app_metadata: { role } });
  await logAuditEvent("web", me.id, "account_created", "profiles", userId, { role });
  refresh();
  if (role === "teacher" && teacher_id) {
    const linked = await supabase.rpc("system_link_teacher", { p_profile: userId, p_teacher: teacher_id });
    if (linked.error) return { error: "Эрх олгосон ч багшийн бүртгэлтэй холбож чадсангүй. Жагсаалтаас «Засах» дарж дахин сонгоно уу." };
  }
  return { ok: true, message: `${email} одоо Google-ээр нэвтэрч болно.` };
}

/**
 * The engineer changes an account's role, its teacher record, or switches it off. Staff roles come from the employee list;
 * portal accounts keep their role. The engineer role itself is never touched from the app (scripts/db.mjs grant-engineer).
 */
export async function updateAccount(profileId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(ENGINEER);
  if (!z.uuid().safeParse(profileId).success) return { error: "Хэрэглэгч олдсонгүй." };
  if (profileId === me.id) return { error: "Өөрийнхөө эрх, төлөвийг өөрчлөх боломжгүй." };

  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role, is_active").eq("id", profileId).maybeSingle();
  if (!target) return { error: "Хэрэглэгч олдсонгүй." };
  if (target.role === "engineer") return { error: "Инженерийн эрхийг зөвхөн скриптээр удирдана." };

  const isActive = fd.get("is_active") === "on";
  let role = target.role;
  let teacherId: string | undefined;
  if (!isPortalRole(target.role)) {
    const parsed = accessSchema.pick({ role: true, teacher_id: true }).safeParse(formObject(fd));
    if (!parsed.success) return invalid(parsed.error);
    role = parsed.data.role;
    teacherId = role === "teacher" ? parsed.data.teacher_id : undefined;
  }

  const { error } = await supabase.from("profiles").update({ role, is_active: isActive }).eq("id", profileId);
  if (error) return failed(error);
  if (!isPortalRole(role)) {
    const linked = await supabase.rpc("system_link_teacher", { p_profile: profileId, p_teacher: teacherId });
    if (linked.error) return failed(linked.error);
  }

  const mirrored = await createAdminClient().auth.admin.updateUserById(profileId, {
    app_metadata: { role },
    ban_duration: isActive ? "none" : BANNED,
  });
  if (mirrored.error) {
    await reportError({
      app: "web",
      kind: "action",
      route: "/system/users",
      message: `updateUserById failed: ${mirrored.error.message}`,
      userId: me.id,
      userRole: me.role,
    });
    return { error: "Эрх хадгалагдсан ч нэвтрэлтийн тохиргоог шинэчилж чадсангүй. Дахин хадгална уу." };
  }
  if (target.is_active !== isActive) await logAuditEvent("web", me.id, isActive ? "account_enabled" : "account_disabled", "profiles", profileId);
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}

/** Signs an account out everywhere (it keeps its role; it just has to sign in again). */
export async function revokeSessions(profileId: string): Promise<ActionState> {
  await requireRole(ENGINEER);
  if (!z.uuid().safeParse(profileId).success) return { error: "Хэрэглэгч олдсонгүй." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("system_revoke_sessions", { p_user: profileId });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: data ? `${data} нэвтрэлтийг цуцаллаа.` : "Идэвхтэй нэвтрэлт байгаагүй." };
}
