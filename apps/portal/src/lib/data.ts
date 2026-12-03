import "server-only";
import { addDays, ubToday } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { requirePortalUser } from "./auth";

// Every read in the portal goes through a portal_* database function, which checks again that the caller may see that
// student (their own record, or a linked child) and returns only the columns the portal shows.

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** The caller's student (a student) or children (a parent), with XP and level. */
export const getMe = cache(async () => {
  const [user, supabase] = await Promise.all([requirePortalUser(), createClient()]);
  const students = must(await supabase.rpc("portal_me"));
  return { user, students };
});

/** The student this page shows: a parent picks a child with ?child=, a student always sees themself. */
export async function getActiveStudent(childParam: string | undefined) {
  const { user, students } = await getMe();
  const active = students.find((s) => s.student_id === childParam) ?? students[0] ?? null;
  return { user, students, active };
}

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

export async function getMoney(studentId: string) {
  const supabase = await createClient();
  const [balances, payments] = await Promise.all([
    supabase.rpc("portal_balances", { p_student: studentId }),
    supabase.rpc("portal_payments", { p_student: studentId }),
  ]);
  return { balances: must(balances), payments: must(payments) };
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
