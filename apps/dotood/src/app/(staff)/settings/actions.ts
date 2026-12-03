"use server";

import { EMPLOYEE_ROLES } from "@eam/core";
import { createAdminClient } from "@eam/server/admin";
import { logAuditEvent } from "@eam/server/audit";
import { reportError } from "@eam/server/errors";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { assignableRoles, canManageAccount, requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";

const ADMIN = ["admin"] as const;
/** 100 years: how Supabase Auth expresses "banned until further notice". */
const BANNED = "876000h";

const newUserSchema = z.object({
  email: z.email("Имэйл хаяг буруу байна.").max(200),
  full_name: z.string({ error: "Нэр оруулна уу." }).min(1, "Нэр оруулна уу.").max(120),
  role: z.enum(EMPLOYEE_ROLES),
  password: z
    .string({ error: "Түр нууц үг оруулна уу." })
    .min(10, "Түр нууц үг дор хаяж 10 тэмдэгт байна.")
    .max(128)
    .regex(/\p{L}/u, "Түр нууц үгэнд үсэг байна.")
    .regex(/\d/, "Түр нууц үгэнд тоо байна."),
  teacher_id: z.uuid().optional(),
});

/**
 * Creates a staff login with a temporary password the admin hands over in person; the person must replace it on first
 * sign-in. The Auth API only creates an inactive account. The role is then granted with the admin's own session, so the
 * database guard decides whether this admin may grant it and the audit log records who did.
 */
export async function createStaffUser(_: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(ADMIN);
  const parsed = newUserSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const { email, full_name, role, password, teacher_id } = parsed.data;
  if (!assignableRoles(me.role).includes(role)) return { error: "Энэ эрхийг та олгох боломжгүй." };
  if (teacher_id && role !== "teacher") return { error: "Багшийн бүртгэлийг зөвхөн багш эрхтэй хүнтэй холбоно." };
  if (!(await underLimit("invite", me.id, 30, 3600))) return { error: "Нэг цагт хэт олон хэрэглэгч үүсгэлээ. Түр хүлээнэ үү." };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
    app_metadata: { must_change_password: true },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists") return { error: "Энэ имэйлээр бүртгэл аль хэдийн байна." };
    await reportError({ app: "web", kind: "action", route: "/settings", message: `createUser failed: ${error?.message}`, userId: me.id, userRole: me.role });
    return { error: "Хэрэглэгч үүсгэж чадсангүй. Дахин оролдоно уу." };
  }
  const userId = data.user.id;

  const supabase = await createClient();
  const granted = await supabase.from("profiles").update({ role, is_active: true }).eq("id", userId).select("id");
  if (granted.error || !granted.data?.length) {
    await admin.auth.admin.deleteUser(userId);
    return granted.error ? failed(granted.error) : { error: "Эрх олгож чадсангүй." };
  }
  if (teacher_id) {
    const linked = await supabase.from("teachers").update({ profile_id: userId }).eq("id", teacher_id);
    if (linked.error) return failed(linked.error);
  }
  // Mirror the role into the token for routing (the database ignores it after the first activation).
  await admin.auth.admin.updateUserById(userId, { app_metadata: { role, must_change_password: true } });
  await logAuditEvent("web", me.id, "account_created", "profiles", userId, { role });
  refresh();
  return { ok: true, message: `${email} хэрэглэгч үүслээ. Түр нууц үгийг биечлэн өгнө үү; анх нэвтрэхэд өөрийн нууц үгээ сонгоно.` };
}

const profileSchema = z.object({
  role: z.enum(EMPLOYEE_ROLES),
  is_active: z.boolean(),
});

export async function updateProfile(profileId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(ADMIN);
  const parsed = profileSchema.safeParse({ role: fd.get("role"), is_active: fd.get("is_active") === "on" });
  if (!parsed.success) return invalid(parsed.error);
  if (!z.uuid().safeParse(profileId).success) return { error: "Хэрэглэгч олдсонгүй." };
  if (profileId === me.id) return { error: "Өөрийнхөө эрх, төлөвийг өөрчлөх боломжгүй." };

  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role, is_active").eq("id", profileId).maybeSingle();
  if (!target) return { error: "Хэрэглэгч олдсонгүй." };
  if (!canManageAccount(me.role, target.role) || !assignableRoles(me.role).includes(parsed.data.role)) {
    return { error: "Энэ хэрэглэгчийн эрхийг та өөрчлөх боломжгүй." };
  }

  // Under the admin's own session: the database guard checks the change and the audit trigger records it.
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", profileId);
  if (error) return failed(error);

  // Mirror the role for routing; a deactivated account is also banned in Auth, which ends its sessions everywhere.
  const mirrored = await createAdminClient().auth.admin.updateUserById(profileId, {
    app_metadata: { role: parsed.data.role },
    ban_duration: parsed.data.is_active ? "none" : BANNED,
  });
  if (mirrored.error) {
    await reportError({
      app: "web",
      kind: "action",
      route: "/settings",
      message: `updateUserById failed: ${mirrored.error.message}`,
      userId: me.id,
      userRole: me.role,
    });
    return { error: "Эрх хадгалагдсан ч нэвтрэлтийн тохиргоог шинэчилж чадсангүй. Дахин хадгална уу." };
  }
  if (target.is_active !== parsed.data.is_active) {
    await logAuditEvent("web", me.id, parsed.data.is_active ? "account_enabled" : "account_disabled", "profiles", profileId);
  }
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}

export async function addBranch(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(ADMIN);
  const parsed = z
    .object({ name: z.string({ error: "Нэр оруулна уу." }).min(1).max(120), address: z.string().max(300).optional(), phone: z.string().max(40).optional() })
    .safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("branches").insert(parsed.data);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Салбар нэмлээ." };
}

export async function addRoom(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(ADMIN);
  const parsed = z
    .object({
      branch_id: z.uuid({ error: "Салбар сонгоно уу." }),
      name: z.string({ error: "Нэр оруулна уу." }).min(1).max(60),
      capacity: z.coerce.number().int().min(1).max(200),
    })
    .safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("rooms").insert(parsed.data);
  if (error) return error.code === "23505" ? { error: "Энэ салбарт ийм нэртэй танхим байна." } : failed(error);
  refresh();
  return { ok: true, message: "Танхим нэмлээ." };
}
