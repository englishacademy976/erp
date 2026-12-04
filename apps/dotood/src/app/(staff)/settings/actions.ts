"use server";

import { EMPLOYEE_ROLES } from "@eam/core";
import { createAdminClient } from "@eam/server/admin";
import { logAuditEvent } from "@eam/server/audit";
import { reportError } from "@eam/server/errors";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { assignableRoles, canManageAccount, MANAGERS, requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";

const ADMIN = ["admin"] as const;
/** 100 years: how Supabase Auth expresses "banned until further notice". */
const BANNED = "876000h";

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
  await requireRole(MANAGERS);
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
