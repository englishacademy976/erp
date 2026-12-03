"use server";

import { createAdminClient } from "@eam/server/admin";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { z } from "zod";
import { requireAccount } from "@/lib/auth";
import type { ActionState } from "@/lib/forms";

const schema = z
  .object({
    password: z
      .string()
      .min(10, "Нууц үг дор хаяж 10 тэмдэгт байна.")
      .max(128, "Нууц үг хэт урт байна.")
      .regex(/\p{L}/u, "Нууц үгэнд дор хаяж нэг үсэг байна.")
      .regex(/\d/, "Нууц үгэнд дор хаяж нэг тоо байна."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Нууц үг таарахгүй байна." });

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAccount({ allowPasswordChange: true });
  const parsed = schema.safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (!(await underLimit("password", user.id, 5, 3600))) return { error: "Хэт олон удаа оролдлоо. Нэг цагийн дараа дахин оролдоно уу." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { error: "Шинэ нууц үг хуучнаасаа өөр байх ёстой." };
    if (error.code === "weak_password") return { error: "Нууц үг хэт сул байна. Илүү урт, үсэг ба тоо холилдсон нууц үг сонгоно уу." };
    return { error: "Нууц үгийг сольж чадсангүй. Дахин оролдоно уу." };
  }

  if (user.mustChangePassword) {
    // The temporary password is gone: lift the flag and refresh the session so the new token no longer carries it.
    await createAdminClient().auth.admin.updateUserById(user.id, { app_metadata: { must_change_password: false } });
    await supabase.auth.refreshSession();
  }
  return { ok: true, message: "Нууц үг солигдлоо." };
}
