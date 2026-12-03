"use server";

import { createAdminClient } from "@eam/server/admin";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requirePortalUser } from "@/lib/auth";

export type FormState = { ok?: boolean; error?: string; message?: string };

const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Нууц үг дор хаяж 8 тэмдэгт байна.")
      .max(128, "Нууц үг хэт урт байна.")
      .regex(/\p{L}/u, "Нууц үгэнд дор хаяж нэг үсэг байна.")
      .regex(/\d/, "Нууц үгэнд дор хаяж нэг тоо байна."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: "Нууц үг таарахгүй байна." });

/** Sets or changes the portal password (after the one-time link, the person signs in with email and password). */
export async function setPassword(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePortalUser({ allowPasswordChange: true });
  const parsed = passwordSchema.safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (!(await underLimit("password", user.id, 5, 3600))) return { error: "Хэт олон удаа оролдлоо. Нэг цагийн дараа дахин оролдоно уу." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { error: "Шинэ нууц үг хуучнаасаа өөр байх ёстой." };
    if (error.code === "weak_password") return { error: "Нууц үг хэт сул байна. Илүү урт нууц үг сонгоно уу." };
    return { error: "Нууц үгийг хадгалж чадсангүй. Дахин оролдоно уу." };
  }
  await createAdminClient().auth.admin.updateUserById(user.id, { app_metadata: { password_set: true, must_change_password: false } });
  await supabase.auth.refreshSession();
  refresh();
  return { ok: true, message: "Нууц үг хадгалагдлаа." };
}

const AVATAR_KEYS = ["owl", "fox", "panda", "tiger", "whale", "eagle", "koala", "penguin", "lion", "rabbit"] as const;

const profileSchema = z.object({
  nickname: z.string().trim().min(1, "Хочоо бичнэ үү.").max(40, "Хоч 40 тэмдэгтээс ихгүй."),
  avatar: z.enum(AVATAR_KEYS),
  goal: z.string().trim().min(1, "Зорилгоо бичнэ үү.").max(200),
  interests: z
    .string()
    .max(300)
    .optional()
    .transform((v) =>
      (v ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 8)
        .map((s) => s.slice(0, 30)),
    ),
  bio: z.string().trim().max(300).optional(),
  leaderboard_opt_in: z.boolean(),
});

/** The student's own profile. The first time it is complete, the database gives profile XP. */
export async function saveProfile(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePortalUser();
  if (user.role !== "student") return { error: "Профайлыг зөвхөн сурагч өөрөө бөглөнө." };
  const parsed = profileSchema.safeParse({
    nickname: fd.get("nickname") ?? "",
    avatar: fd.get("avatar"),
    goal: fd.get("goal") ?? "",
    interests: fd.get("interests") ?? undefined,
    bio: fd.get("bio") ?? undefined,
    leaderboard_opt_in: fd.get("leaderboard_opt_in") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("portal_save_profile", {
    p_nickname: parsed.data.nickname,
    p_avatar: parsed.data.avatar,
    p_goal: parsed.data.goal,
    p_interests: parsed.data.interests,
    p_bio: parsed.data.bio ?? "",
    p_leaderboard_opt_in: parsed.data.leaderboard_opt_in,
  });
  if (error) return { error: "Хадгалж чадсангүй. Дахин оролдоно уу." };
  refresh();
  return { ok: true, message: "Профайл хадгалагдлаа." };
}
