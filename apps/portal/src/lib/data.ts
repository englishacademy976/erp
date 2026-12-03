import "server-only";
import { addDays, ubToday } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { requirePortalUser } from "./auth";

// Every read in the portal goes through a portal_* database function, which checks again that the caller is that
// student and returns only the columns the portal shows. The portal shows no payment information.

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** The signed-in student with profile, XP and level (null if the account is not linked to a student record). */
export const getMe = cache(async () => {
  const [user, supabase] = await Promise.all([requirePortalUser(), createClient()]);
  const rows = must(await supabase.rpc("portal_me"));
  return { user, me: rows[0] ?? null };
});

/** Lessons around today, split into upcoming and past (the clock is read here, after the request, not during render). */
export async function getSchedule(studentId: string, daysBack = 14, daysAhead = 14) {
  const supabase = await createClient();
  const today = ubToday();
  const rows = must(await supabase.rpc("portal_schedule", { p_student: studentId, p_from: addDays(today, -daysBack), p_to: addDays(today, daysAhead) }));
  const now = Date.now();
  return {
    upcoming: rows.filter((s) => new Date(s.ends_at).getTime() > now),
    past: rows.filter((s) => new Date(s.ends_at).getTime() <= now).reverse(),
  };
}

export type Lesson = Awaited<ReturnType<typeof getSchedule>>["upcoming"][number];

export async function getAttendance(studentId: string) {
  const supabase = await createClient();
  return must(await supabase.rpc("portal_attendance", { p_student: studentId }));
}

export async function getResults(studentId: string) {
  const supabase = await createClient();
  return must(await supabase.rpc("portal_results", { p_student: studentId }));
}

export async function getAchievements(studentId: string) {
  const supabase = await createClient();
  const [xp, badges, board] = await Promise.all([
    supabase.rpc("portal_xp", { p_student: studentId, p_limit: 30 }),
    supabase.rpc("portal_badges", { p_student: studentId }),
    supabase.rpc("portal_leaderboard", { p_student: studentId }),
  ]);
  return { xp: must(xp), badges: must(badges), board: must(board) };
}
