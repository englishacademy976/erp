"use server";

import { createAdminClient } from "@eam/server/admin";
import { supabasePublishableKey, supabaseUrl } from "@eam/server/env";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { z } from "zod";
import { requirePortalUser } from "@/lib/auth";
import { firstIssue, type FormState } from "@/lib/form";

const newPassword = z
  .string()
  .min(8, "Нууц үг дор хаяж 8 тэмдэгт байна.")
  .max(128, "Нууц үг хэт урт байна.")
  .regex(/\p{L}/u, "Нууц үгэнд дор хаяж нэг үсэг байна.")
  .regex(/\d/, "Нууц үгэнд дор хаяж нэг тоо байна.");

const passwordSchema = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Шинэ нууц үгүүд таарахгүй байна." });

const changeSchema = z
  .object({ current: z.string().min(1, "Одоогийн нууц үгээ оруулна уу.").max(200), password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { message: "Шинэ нууц үгүүд таарахгүй байна." })
  .refine((v) => v.password !== v.current, { message: "Шинэ нууц үг хуучнаасаа өөр байх ёстой." });

/** Sign-in methods of a one-time link (the office's QR or link, or a password reset). */
const LINK_METHODS = new Set(["otp", "magiclink", "recovery", "invite"]);
const LINK_WINDOW_SECONDS = 30 * 60;

/** Saves the new password and records that the account has one (the portal then stops asking for it). */
async function savePassword(userId: string, password: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (error.code === "same_password") return { error: "Шинэ нууц үг хуучнаасаа өөр байх ёстой." };
    if (error.code === "weak_password") return { error: "Нууц үг хэт сул байна. Илүү урт нууц үг сонгоно уу." };
    return { error: "Нууц үгийг хадгалж чадсангүй. Дахин оролдоно уу." };
  }
  await createAdminClient().auth.admin.updateUserById(userId, { app_metadata: { password_set: true, must_change_password: false } });
  await supabase.auth.refreshSession();
  refresh();
  return { ok: true, message: "Нууц үг хадгалагдлаа. Дараа нэвтрэхдээ шинэ нууц үгээ ашиглана." };
}

/**
 * Chooses a password without the current one: only on an account that has none yet, or within 30 minutes of signing in
 * with a one-time link from the office (which is how a forgotten password is reset). Otherwise use changePassword.
 */
export async function setPassword(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePortalUser({ allowPasswordChange: true });
  const parsed = passwordSchema.safeParse({ password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return firstIssue(parsed.error);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { app_metadata?: { password_set?: boolean }; amr?: { method?: string; timestamp?: number }[] } | undefined;
  const now = Math.floor(Date.now() / 1000);
  const viaFreshLink = (claims?.amr ?? []).some((a) => LINK_METHODS.has(String(a.method)) && now - Number(a.timestamp ?? 0) < LINK_WINDOW_SECONDS);
  if (claims?.app_metadata?.password_set === true && !viaFreshLink) {
    return { error: "Нууц үгээ солихын тулд одоогийн нууц үгээ оруулна уу (Профайл → Нууц үг солих)." };
  }
  if (!(await underLimit("password", user.id, 5, 3600))) return { error: "Хэт олон удаа оролдлоо. Нэг цагийн дараа дахин оролдоно уу." };
  return savePassword(user.id, parsed.data.password);
}

/** Changes the password after checking the current one. */
export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requirePortalUser({ allowPasswordChange: true });
  const parsed = changeSchema.safeParse({ current: fd.get("current"), password: fd.get("password"), confirm: fd.get("confirm") });
  if (!parsed.success) return firstIssue(parsed.error);
  if (!(await underLimit("password", user.id, 5, 3600))) return { error: "Хэт олон удаа оролдлоо. Нэг цагийн дараа дахин оролдоно уу." };

  // Checks the current password on a throwaway client, so the browser's session is untouched, then ends that check's session.
  const check = createStatelessClient(supabaseUrl, supabasePublishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await check.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (error) return { error: "Одоогийн нууц үг буруу байна." };
  await check.auth.signOut({ scope: "local" });

  return savePassword(user.id, parsed.data.password);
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
  await requirePortalUser();
  const parsed = profileSchema.safeParse({
    nickname: fd.get("nickname") ?? "",
    avatar: fd.get("avatar"),
    goal: fd.get("goal") ?? "",
    interests: fd.get("interests") ?? undefined,
    bio: fd.get("bio") ?? undefined,
    leaderboard_opt_in: fd.get("leaderboard_opt_in") === "on",
  });
  if (!parsed.success) return firstIssue(parsed.error);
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
