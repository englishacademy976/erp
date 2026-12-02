"use server";

import { Constants } from "@eam/db";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const ADMIN = ["admin"] as const;

const newUserSchema = z.object({
  email: z.email("Имэйл хаяг буруу байна."),
  full_name: z.string({ error: "Нэр оруулна уу." }).min(1, "Нэр оруулна уу."),
  role: z.enum(Constants.public.Enums.app_role),
  password: z.string({ error: "Түр нууц үг оруулна уу." }).min(10, "Түр нууц үг дор хаяж 10 тэмдэгт байна."),
  teacher_id: z.uuid().optional(),
});

/**
 * Creates a staff login with a temporary password the admin hands over in person.
 * The role goes into app_metadata, which the profile trigger reads; users cannot change it themselves.
 */
export async function createStaffUser(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole([...ADMIN]);
  const parsed = newUserSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const { email, full_name, role, password, teacher_id } = parsed.data;

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name },
    app_metadata: { role },
  });
  if (error) return { error: error.code === "email_exists" ? "Энэ имэйлээр бүртгэл аль хэдийн байна." : `Үүсгэж чадсангүй: ${error.message}` };

  if (teacher_id && data.user) {
    const supabase = await createClient();
    const linked = await supabase.from("teachers").update({ profile_id: data.user.id }).eq("id", teacher_id);
    if (linked.error) return failed(linked.error);
  }
  refresh();
  return { ok: true, message: `${email} хэрэглэгч үүслээ. Түр нууц үгийг хүлээлгэж өгөөд, нэвтэрсний дараа солиулна уу.` };
}

const profileSchema = z.object({
  role: z.enum(Constants.public.Enums.app_role),
  is_active: z.boolean(),
});

export async function updateProfile(profileId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole([...ADMIN]);
  const parsed = profileSchema.safeParse({ role: fd.get("role"), is_active: fd.get("is_active") === "on" });
  if (!parsed.success) return invalid(parsed.error);
  if (profileId === me.id && (parsed.data.role !== "admin" || !parsed.data.is_active)) {
    return { error: "Өөрийнхөө админ эрхийг хасах боломжгүй." };
  }
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", profileId);
  if (error) return failed(error);

  // Keep app_metadata in step so the role survives a profile rebuild.
  await createAdminClient().auth.admin.updateUserById(profileId, { app_metadata: { role: parsed.data.role } });
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}

export async function addBranch(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole([...ADMIN]);
  const parsed = z
    .object({ name: z.string({ error: "Нэр оруулна уу." }).min(1), address: z.string().optional(), phone: z.string().optional() })
    .safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("branches").insert(parsed.data);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Салбар нэмлээ." };
}

export async function addRoom(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole([...ADMIN]);
  const parsed = z
    .object({
      branch_id: z.uuid({ error: "Салбар сонгоно уу." }),
      name: z.string({ error: "Нэр оруулна уу." }).min(1),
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
