import "server-only";
import { addDays, endOfMonth, startOfMonth, ubDate, ubInstant, ubToday } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { must } from "./util";

export type TeacherName = { id: string; full_name: string; color: string; is_active: boolean };

/**
 * Every teacher's name and colour, for anyone on the staff. The information officer and teachers cannot read the
 * teachers table (it holds pay rates), so this goes through teacher_names(), which returns nothing else.
 */
export const getTeacherNames = cache(async (): Promise<TeacherName[]> => {
  const supabase = await createClient();
  return must(await supabase.rpc("teacher_names"));
});

/**
 * Fills the `teachers` embed on rows where row-level security left it empty (info officers, and a teacher looking at a
 * colleague's lesson). Costs one query, and only when a name is missing.
 */
export async function withTeacherNames<T extends { teacher_id: string | null; teachers: unknown }>(rows: T[]): Promise<T[]> {
  if (!rows.some((r) => r.teacher_id && !r.teachers)) return rows;
  const byId = new Map((await getTeacherNames()).map((t) => [t.id, t]));
  return rows.map((r) => (r.teacher_id && !r.teachers ? ({ ...r, teachers: byId.get(r.teacher_id) ?? null } as T) : r));
}

/** Every teacher with hours and pay for one calendar month (YYYY-MM-01). */
export async function listTeachers(month: string) {
  const supabase = await createClient();
  const today = ubToday();
  const monthEnd = endOfMonth(month) < today ? endOfMonth(month) : today;
  const [teachers, hours] = await Promise.all([
    supabase.from("teachers").select("*, branches(name)").order("is_active", { ascending: false }).order("full_name"),
    supabase.rpc("teacher_hours", { p_from: month, p_to: monthEnd }),
  ]);
  const byTeacher = new Map(must(hours).map((h) => [h.teacher_id, h]));
  return must(teachers).map((t) => ({ ...t, hours: byTeacher.get(t.id) }));
}

export async function getTeacher(id: string) {
  const supabase = await createClient();
  const today = ubToday();
  const sixMonthsAgo = startOfMonth(addDays(startOfMonth(today), -150));

  const [teacher, shifts, logs, sessions, groups, branches] = await Promise.all([
    supabase.from("teachers").select("*, branches(name)").eq("id", id).maybeSingle(),
    supabase.from("teacher_shifts").select("*").eq("teacher_id", id).order("weekday").order("start_time"),
    supabase.from("teacher_work_logs").select("*").eq("teacher_id", id).gte("work_date", addDays(today, -90)).order("work_date", { ascending: false }),
    supabase
      .from("class_sessions")
      .select("id, starts_at, ends_at, status, groups(id, code), rooms(name)")
      .eq("teacher_id", id)
      .gte("starts_at", ubInstant(sixMonthsAgo).toISOString())
      .lt("starts_at", ubInstant(addDays(today, 14)).toISOString())
      .order("starts_at"),
    supabase.from("group_overview").select("id, code, course_name, status, enrolled, capacity").eq("teacher_id", id).in("status", ["active", "planned"]),
    supabase.from("branches").select("id, name").order("name"),
  ]);

  const t = must(teacher);
  if (!t) return null;
  const allSessions = must(sessions);
  const allLogs = must(logs);
  const now = Date.now();

  // Hours per month for the chart: taught lessons plus logged extra hours.
  const months = new Map<string, { month: string; teaching: number; extra: number }>();
  for (let m = sixMonthsAgo; m <= today; m = addDays(endOfMonth(m), 1)) months.set(m, { month: m, teaching: 0, extra: 0 });
  for (const s of allSessions) {
    if (s.status === "cancelled" || new Date(s.ends_at).getTime() > now) continue;
    const bucket = months.get(startOfMonth(ubDate(s.starts_at)));
    if (bucket) bucket.teaching += (new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 3_600_000;
  }
  for (const l of allLogs) {
    const bucket = months.get(startOfMonth(l.work_date));
    if (bucket) bucket.extra += Number(l.hours);
  }

  return {
    teacher: t,
    shifts: must(shifts),
    logs: allLogs,
    upcoming: allSessions.filter((s) => s.status !== "cancelled" && new Date(s.ends_at).getTime() > now).slice(0, 12),
    monthly: [...months.values()].map((m) => ({ ...m, teaching: Math.round(m.teaching * 10) / 10, extra: Math.round(m.extra * 10) / 10 })),
    groups: must(groups),
    branches: must(branches),
  };
}
