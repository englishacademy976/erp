import "server-only";
import { cache } from "react";
import { courseStages } from "@eam/core";
import { ubDate, ubToday, type Enums } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import type { Slot } from "../clashes";
import { getTeacherNames, withTeacherNames } from "./teachers";
import { must, searchTerm } from "./util";

/** Whether someone else took the lesson: its teacher is not the one that stage of the class belongs to. */
function isCovered(lesson: { starts_at: string; teacher_id: string | null }, stages: { start_date: string; end_date: string; teacher_id: string | null }[]) {
  const day = ubDate(lesson.starts_at);
  const stage = stages.find((s) => s.start_date <= day && day <= s.end_date);
  return Boolean(stage && lesson.teacher_id && lesson.teacher_id !== stage.teacher_id);
}

export type GroupFilters = { q?: string; status?: Enums<"group_status"> | "all"; program?: Enums<"program_type"> };

export async function listGroups(filters: GroupFilters) {
  const supabase = await createClient();
  let query = supabase.from("group_overview").select("*").order("start_date", { ascending: false }).limit(300);
  if (!filters.status) query = query.in("status", ["active", "planned"]);
  else if (filters.status !== "all") query = query.eq("status", filters.status);
  if (filters.program) query = query.eq("program", filters.program);
  const term = searchTerm(filters.q);
  if (term) query = query.or(`code.ilike.%${term}%,course_name.ilike.%${term}%,teacher_name.ilike.%${term}%`);
  return must(await query);
}

export async function getGroup(id: string) {
  const supabase = await createClient();
  const [group, stages, enrollments, balances, sessions, attendance] = await Promise.all([
    supabase.from("group_overview").select("*").eq("id", id).maybeSingle(),
    supabase.from("class_stages").select("position, name, start_date, end_date, teacher_id").eq("group_id", id).order("position"),
    supabase
      .from("enrollments")
      .select("id, status, enrolled_on, tuition, discount, students(id, code, first_name, last_name, phone, level)")
      .eq("group_id", id)
      .order("enrolled_on"),
    supabase.from("enrollment_balances").select("enrollment_id, due, paid, balance").eq("group_id", id),
    supabase.from("class_sessions").select("id, starts_at, ends_at, status, topic, teacher_id, teachers(full_name)").eq("group_id", id).order("starts_at"),
    supabase.from("attendance").select("student_id, session_id, status, class_sessions!inner(group_id)").eq("class_sessions.group_id", id).limit(5000),
  ]);

  const g = must(group);
  if (!g) return null;

  const balanceByEnrollment = new Map(must(balances).map((b) => [b.enrollment_id ?? "", b]));
  const attendanceByStudent = new Map<string, { total: number; attended: number }>();
  const markedSessions = new Set<string>();
  for (const a of must(attendance)) {
    markedSessions.add(a.session_id);
    const entry = attendanceByStudent.get(a.student_id) ?? { total: 0, attended: 0 };
    entry.total += 1;
    if (a.status === "present" || a.status === "late") entry.attended += 1;
    attendanceByStudent.set(a.student_id, entry);
  }

  return {
    group: g,
    roster: must(enrollments).map((e) => ({
      ...e,
      balance: balanceByEnrollment.get(e.id),
      attendance: e.students ? attendanceByStudent.get(e.students.id) : undefined,
    })),
    stages: must(stages),
    sessions: (await withTeacherNames(must(sessions))).map((s) => ({ ...s, covered: isCovered(s, must(stages)) })),
    markedSessions,
    /** Request time, read here so components stay pure. */
    now: Date.now(),
  };
}

/** What the class form offers: the courses on sale (each has its stages) and the teachers. */
export async function getClassFormOptions() {
  const supabase = await createClient();
  const [courses, teachers] = await Promise.all([
    supabase.from("courses").select("id, code, name, session_minutes, price, stages").eq("is_active", true).order("created_at"),
    supabase.from("teachers").select("id, full_name").eq("is_active", true).order("full_name"),
  ]);
  return { courses: must(courses).filter((c) => courseStages(c.stages).length), teachers: must(teachers) };
}

/** One lesson with its roster and marks. Cached per request so a dialog title and body share it. */
export const getSession = cache(async (id: string) => {
  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from("class_sessions")
    .select("*, teachers(id, full_name), groups(id, code, courses(name, program), class_stages(start_date, end_date, teacher_id))")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!session) return null;

  const [roster, marks, teachers, [named]] = await Promise.all([
    supabase
      .from("enrollments")
      .select("status, students(id, code, first_name, last_name)")
      .eq("group_id", session.group_id)
      .in("status", ["active", "completed"]),
    supabase.from("attendance").select("student_id, status, note").eq("session_id", id),
    getTeacherNames(),
    withTeacherNames([session]),
  ]);

  return {
    session: named ?? session,
    covered: isCovered(session, session.groups?.class_stages ?? []),
    students: must(roster)
      .map((r) => r.students)
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .toSorted((a, b) => a.last_name.localeCompare(b.last_name)),
    marks: new Map(must(marks).map((m) => [m.student_id, m])),
    started: new Date(session.starts_at).getTime() <= Date.now(),
    teachers: teachers.filter((t) => t.is_active),
  };
});

/** Every class that is running or still to start, with its stages. */
export const getRunningClasses = cache(async () => {
  const supabase = await createClient();
  return must(
    await supabase
      .from("groups")
      .select(
        `id, code, capacity, weekdays, start_time, end_time, start_date, end_date, courses(name), enrollments(count),
        class_stages(position, name, start_date, end_date, teacher_id)`,
      )
      .eq("enrollments.status", "active")
      .in("status", ["planned", "active"])
      .gte("end_date", ubToday())
      .order("start_date")
      .order("start_time")
      .order("code")
      .order("position", { referencedTable: "class_stages" }),
  ).map((c) => ({ ...c, students: c.enrollments[0]?.count ?? 0 }));
});

/** The hours each stage of those classes takes from its teacher. */
export async function getSlots(): Promise<Slot[]> {
  const classes = await getRunningClasses();
  const today = ubToday();
  return classes.flatMap((c) =>
    c.class_stages
      .filter((s) => s.end_date >= today)
      .map((s) => ({ ...s, id: `${c.id}:${s.position}`, code: c.code, weekdays: c.weekdays, start_time: c.start_time, end_time: c.end_time })),
  );
}

/** The office's allocation page: current classes, who may teach them, and when each teacher works. */
export async function getAllocation() {
  const supabase = await createClient();
  const [classes, slots, names, teachers, shifts] = await Promise.all([
    getRunningClasses(),
    getSlots(),
    getTeacherNames(),
    supabase.from("teachers").select("id, full_name, color").eq("is_active", true).order("full_name"),
    supabase.from("teacher_shifts").select("teacher_id, weekday, start_time, end_time").order("start_time"),
  ]);
  return {
    classes,
    slots,
    teachers: must(teachers),
    /** Also those who no longer teach, for the classes still in their name. */
    names: new Map(names.map((t) => [t.id, t.full_name])),
    shifts: must(shifts),
  };
}
