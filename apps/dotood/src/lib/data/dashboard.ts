import "server-only";
import { canAdmit, type AppRole } from "@eam/core";
import { addDays, endOfMonth, startOfMonth, ubDate, ubInstant, ubToday } from "@eam/db";
import { cache } from "react";
import { createClient } from "@eam/server/supabase";
import { withTeacherNames } from "./teachers";
import { must } from "./util";

/** Every figure on the staff dashboard. Cached per request: the tiles and the charts share one fetch. */
export const getDashboardStats = cache(async () => {
  const supabase = await createClient();
  const today = ubToday();
  const yearAgo = addDays(today, -364);

  const [summary, revenue, enrollments, attendance, programs, funnel, ielts, hours, debtors] = await Promise.all([
    supabase.rpc("dashboard_summary").single(),
    supabase.rpc("revenue_by_month", { p_months: 12 }),
    supabase.rpc("enrollments_by_month", { p_months: 12 }),
    supabase.rpc("attendance_by_week", { p_weeks: 12 }),
    supabase.rpc("revenue_by_program", { p_from: yearAgo, p_to: today }),
    supabase.rpc("lead_funnel"),
    supabase.rpc("exam_progress", { p_exam: "ielts_mock", p_months: 12 }),
    supabase.rpc("teacher_hours", { p_from: startOfMonth(today), p_to: today }),
    supabase
      .from("student_balances")
      .select("student_id, code, first_name, last_name, phone, balance, last_paid_on")
      .gt("balance", 0)
      .order("balance", { ascending: false })
      .limit(6),
  ]);

  return {
    summary: must(summary),
    revenue: must(revenue),
    enrollments: must(enrollments),
    attendance: must(attendance),
    programs: must(programs),
    funnel: must(funnel),
    ielts: must(ielts),
    hours: must(hours),
    debtors: must(debtors),
  };
});

// One literal (no concatenation) so supabase-js can type the rows; whitespace and line breaks are ignored.
const SESSION_FIELDS = `id, starts_at, ends_at, status, topic, room_id, group_id, teacher_id,
  rooms(id, name, branch_id), teachers(id, full_name, color), groups(code, courses(name, program))`;

/**
 * Every lesson on one Ulaanbaatar calendar day, with the rooms to lay them out in.
 * Pass teacherId for a teacher's own day: RLS also lets a teacher see lessons of classes they once covered.
 */
export async function getDaySessions(date = ubToday(), teacherId?: string) {
  const supabase = await createClient();
  let query = supabase
    .from("class_sessions")
    .select(SESSION_FIELDS)
    .gte("starts_at", ubInstant(date).toISOString())
    .lt("starts_at", ubInstant(addDays(date, 1)).toISOString())
    .order("starts_at");
  if (teacherId) query = query.eq("teacher_id", teacherId);
  const [sessions, rooms] = await Promise.all([query, supabase.from("rooms").select("id, name, capacity, branches(id, name)").order("name")]);
  return { sessions: await withTeacherNames(must(sessions)), rooms: must(rooms) };
}

export type DaySession = Awaited<ReturnType<typeof getDaySessions>>["sessions"][number];
export type DayRoom = Awaited<ReturnType<typeof getDaySessions>>["rooms"][number];

/** A teacher's own month: lessons taught, extra hours and pay so far. */
export const getTeacherMonth = cache(async (teacherId: string) => {
  const supabase = await createClient();
  const today = ubToday();
  const [hours, groups, upcoming] = await Promise.all([
    supabase.rpc("teacher_hours", { p_from: startOfMonth(today), p_to: today }),
    supabase.from("group_overview").select("*").eq("teacher_id", teacherId).in("status", ["active", "planned"]).order("start_date"),
    supabase
      .from("class_sessions")
      .select(SESSION_FIELDS)
      .eq("teacher_id", teacherId)
      .gte("starts_at", new Date().toISOString())
      .lt("starts_at", ubInstant(addDays(today, 7)).toISOString())
      .neq("status", "cancelled")
      .order("starts_at")
      .limit(20),
  ]);
  return {
    hours: must(hours).find((h) => h.teacher_id === teacherId) ?? null,
    groups: must(groups),
    upcoming: must(upcoming),
  };
});

/** Tasks the user created or was given. RLS lets admins read every task; the to-do list is still personal. */
export const mine = (userId: string) => `created_by.eq.${userId},assigned_to.eq.${userId}`;

/** Days in and around a month that have something on, for the calendar dots. */
export async function getCalendarMarks(month: string, user: { id: string; role: string; teacherId: string | null }) {
  const supabase = await createClient();
  const from = addDays(startOfMonth(month), -7);
  const to = addDays(endOfMonth(month), 14);
  const staff = user.role !== "teacher";
  const [tasks, starts, followUps, lessons] = await Promise.all([
    supabase.from("tasks").select("due_date").or(mine(user.id)).gte("due_date", from).lte("due_date", to).eq("done", false),
    staff ? supabase.from("groups").select("start_date").gte("start_date", from).lte("start_date", to) : Promise.resolve({ data: [], error: null }),
    canAdmit(user.role as AppRole)
      ? supabase.from("leads").select("next_follow_up").gte("next_follow_up", from).lte("next_follow_up", to).not("stage", "in", "(enrolled,lost)")
      : Promise.resolve({ data: [], error: null }),
    !staff && user.teacherId
      ? supabase
          .from("class_sessions")
          .select("starts_at")
          .eq("teacher_id", user.teacherId)
          .neq("status", "cancelled")
          .gte("starts_at", ubInstant(from).toISOString())
          .lt("starts_at", ubInstant(addDays(to, 1)).toISOString())
      : Promise.resolve({ data: [], error: null }),
  ]);
  const days = new Set<string>();
  for (const t of must(tasks)) if (t.due_date) days.add(t.due_date);
  for (const g of must(starts) as { start_date: string }[]) days.add(g.start_date);
  for (const l of must(followUps) as { next_follow_up: string | null }[]) if (l.next_follow_up) days.add(l.next_follow_up);
  for (const s of must(lessons) as { starts_at: string }[]) days.add(ubDate(s.starts_at));
  return days;
}

/** The signed-in user's to-do list: open tasks first by due date, then what was ticked off in the last few days. */
export async function getMyTasks(userId: string) {
  const supabase = await createClient();
  const since = new Date(Date.now() - 3 * 86_400_000).toISOString();
  return must(
    await supabase
      .from("tasks")
      .select("id, title, due_date, done")
      .or(mine(userId))
      .or(`done.eq.false,done_at.gte.${since}`)
      .order("done")
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(10),
  );
}

export async function getRecentEnrollments(limit = 8) {
  const supabase = await createClient();
  return must(
    await supabase
      .from("enrollments")
      .select("id, enrolled_on, students(id, first_name, last_name), groups(code)")
      .order("enrolled_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit),
  );
}
