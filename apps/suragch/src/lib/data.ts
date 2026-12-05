import "server-only";
import { addDays, ubToday } from "@eam/db";
import { redirect } from "next/navigation";
import { cache } from "react";
import { requirePortalUser } from "./auth";
import { createPortalClient } from "./sample";

// Every read in the portal goes through a portal_* database function, which acts only on the signed-in student and
// returns only the columns the portal shows. The portal shows no payment information.

function must<T>(result: { data: T | null; error: { message: string } | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** The signed-in student with profile, XP and level (null if the account is not linked to a student record), whoever they are yet. */
export const readMe = cache(async () => {
  const [user, supabase] = await Promise.all([requirePortalUser(), createPortalClient()]);
  const rows = must(await supabase.rpc("portal_me"));
  return { user, me: rows[0] ?? null };
});

/** The same, for every page past the first visit: a student who has not said who they are, or left no phone, goes and does that first. */
export async function getMe() {
  const found = await readMe();
  if (found.me?.details_needed || found.me?.phone_needed) redirect("/welcome");
  return found;
}

export type Me = NonNullable<Awaited<ReturnType<typeof getMe>>["me"]>;

/** Lessons around today, split into upcoming and past (the clock is read here, after the request, not during render). */
export async function getSchedule(daysBack = 14, daysAhead = 14) {
  const { me } = await getMe();
  if (!me) return { upcoming: [], past: [] };
  const supabase = await createPortalClient();
  const today = ubToday();
  const rows = must(await supabase.rpc("portal_schedule", { p_student: me.student_id, p_from: addDays(today, -daysBack), p_to: addDays(today, daysAhead) }));
  const now = Date.now();
  return {
    upcoming: rows.filter((s) => new Date(s.ends_at).getTime() > now),
    past: rows.filter((s) => new Date(s.ends_at).getTime() <= now).reverse(),
  };
}

export type Lesson = Awaited<ReturnType<typeof getSchedule>>["upcoming"][number];

/** Every lesson of this month and the next: the home's calendar. */
export const getCalendar = cache(async () => {
  const { me } = await getMe();
  if (!me) return [];
  const supabase = await createPortalClient();
  const from = `${ubToday().slice(0, 7)}-01`;
  const next = addDays(from, 32).slice(0, 7);
  const to = addDays(`${addDays(`${next}-01`, 32).slice(0, 7)}-01`, -1);
  return must(await supabase.rpc("portal_schedule", { p_student: me.student_id, p_from: from, p_to: to }));
});

export const getAttendance = cache(async () => {
  const { me } = await getMe();
  if (!me) return [];
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_attendance", { p_student: me.student_id }));
});

export const getResults = cache(async () => {
  const { me } = await getMe();
  if (!me) return [];
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_results", { p_student: me.student_id }));
});

export type ExamResult = Awaited<ReturnType<typeof getResults>>[number];

/** The student's classmates by XP: only those who agreed to be listed. */
export const getLeaderboard = cache(async () => {
  const { me } = await getMe();
  if (!me) return [];
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_leaderboard", { p_student: me.student_id }));
});

export async function getAchievements() {
  const { me } = await getMe();
  if (!me) return { xp: [], badges: [], board: [] };
  const supabase = await createPortalClient();
  const [xp, badges, board] = await Promise.all([
    supabase.rpc("portal_xp", { p_student: me.student_id, p_limit: 30 }),
    supabase.rpc("portal_badges", { p_student: me.student_id }),
    getLeaderboard(),
  ]);
  return { xp: must(xp), badges: must(badges), board };
}

/** The daily-words plan: today's day number, streak and totals. Null when the student's courses have no daily words. */
export const getVocabPlan = cache(async () => {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_vocab_plan"))[0] ?? null;
});

export type VocabPlan = NonNullable<Awaited<ReturnType<typeof getVocabPlan>>>;

/** Every open day, newest first, with how many of its words the student knows. */
export async function getVocabDays() {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_vocab_days"));
}

export type VocabDay = Awaited<ReturnType<typeof getVocabDays>>[number];

export async function getVocabWords(day: number) {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_vocab_words", { p_day: day }));
}

export type VocabWord = Awaited<ReturnType<typeof getVocabWords>>[number];

/** The homework of the student's classes, newest due date first. */
export const getHomework = cache(async () => {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_homework"));
});

export type Homework = Awaited<ReturnType<typeof getHomework>>[number];

export async function getHomeworkItem(id: string) {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_homework_item", { p_id: id }))[0] ?? null;
}

export type HomeworkItem = NonNullable<Awaited<ReturnType<typeof getHomeworkItem>>>;

export async function getRequests() {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_requests"));
}

export type StudentRequest = Awaited<ReturnType<typeof getRequests>>[number];

/** The student's classes (current first) with dates and lessons held, for the course plan. */
export const getCourses = cache(async () => {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_courses"));
});

/** The stages of the student's current classes: their lessons, those held and those the student missed. */
export const getStages = cache(async () => {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_stages"));
});

export type Stage = Awaited<ReturnType<typeof getStages>>[number];

/** The days on which words became known, oldest first, and how many. */
export async function getWordGrowth() {
  const supabase = await createPortalClient();
  return must(await supabase.rpc("portal_word_growth"));
}

export type Course = Awaited<ReturnType<typeof getCourses>>[number];
