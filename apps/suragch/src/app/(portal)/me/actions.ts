"use server";

import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requirePortalUser } from "@/lib/auth";
import { firstIssue, type FormState } from "@/lib/form";
import { saveOwnPhone } from "@/lib/phone";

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

/** The student's own phone, from the settings. The office sees the new number at once. */
export async function savePhone(_: FormState, fd: FormData): Promise<FormState> {
  const refused = await saveOwnPhone(fd);
  if (refused) return refused;
  refresh();
  return { ok: true, message: "Утасны дугаар солигдлоо. Сургалтын албанд шинэ дугаар тань шууд харагдана." };
}
