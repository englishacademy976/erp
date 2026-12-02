"use server";

import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

const schema = z
  .object({
    password: z.string().min(10, "Нууц үг дор хаяж 10 тэмдэгт байна."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Нууц үг таарахгүй байна." });

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = schema.safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.code === "same_password" ? "Шинэ нууц үг хуучнаасаа өөр байх ёстой." : `Солиж чадсангүй: ${error.message}` };
  return { ok: true, message: "Нууц үг солигдлоо." };
}
