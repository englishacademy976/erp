import "server-only";
import { cache } from "react";
import { ubToday, type Enums } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import type { Slot } from "../clashes";
import { getTeacherNames, withTeacherNames } from "./teachers";
import { must, searchTerm } from "./util";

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
  const [group, enrollments, balances, sessions, attendance] = await Promise.all([
    supabase.from("group_overview").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("enrollments")
      .select("id, status, enrolled_on, tuition, discount, students(id, code, first_name, last_name, phone, level)")
      .eq("group_id", id)
      .order("enrolled_on"),
    supabase.from("enrollment_balances").select("enrollment_id, due, paid, balance").eq("group_id", id),
    supabase
      .from("class_sessions")
      .select("id, starts_at, ends_at, status, topic, teacher_id, teachers(full_name), rooms(name)")
      .eq("group_id", id)
      .order("starts_at"),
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
    sessions: await withTeacherNames(must(sessions)),
    markedSessions,
    /** Request time, read here so components stay pure. */
    now: Date.now(),
  };
}

/** Options for the class form. */
export async function getGroupFormOptions() {
  const supabase = await createClient();
  const [courses, teachers, rooms, branches] = await Promise.all([
    supabase.from("courses").select("id, code, name, program, total_sessions, session_minutes, price, stages").eq("is_active", true).order("code"),
    supabase.from("teachers").select("id, full_name, specialties").eq("is_active", true).order("full_name"),
    supabase.from("rooms").select("id, name, capacity, branch_id, branches(name)").order("name"),
    supabase.from("branches").select("id, name").order("name"),
  ]);
  return { courses: must(courses), teachers: must(teachers), rooms: must(rooms), branches: must(branches) };
}

/** One lesson with its roster and marks. Cached per request so a dialog title and body share it. */
export const getSession = cache(async (id: string) => {
  const supabase = await createClient();
  const { data: session, error } = await supabase
    .from("class_sessions")
    .select("*, teachers(id, full_name), rooms(name), groups(id, code, teacher_id, courses(name, program))")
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
    students: must(roster)
      .map((r) => r.students)
      .filter((s): s is NonNullable<typeof s> => Boolean(s))
      .toSorted((a, b) => a.last_name.localeCompare(b.last_name)),
    marks: new Map(must(marks).map((m) => [m.student_id, m])),
    started: new Date(session.starts_at).getTime() <= Date.now(),
    teachers: teachers.filter((t) => t.is_active),
  };
});

/** Every class that is running or still to start, as the hours it takes from a teacher and a room. */
export const getSlots = cache(async (): Promise<Slot[]> => {
  const supabase = await createClient();
  return must(
    await supabase
      .from("groups")
      .select("id, code, teacher_id, room_id, weekdays, start_time, end_time, start_date, end_date")
      .in("status", ["planned", "active"])
      .gte("end_date", ubToday())
      .order("start_time")
      .order("code"),
  );
});

/** The office's allocation page: current classes, who may teach them, when each teacher works, and the rooms. */
export const getAllocation = cache(async () => {
  const supabase = await createClient();
  const [slots, names, classes, teachers, shifts, rooms, branches] = await Promise.all([
    getSlots(),
    getTeacherNames(),
    supabase.from("group_overview").select("id, course_name, enrolled, capacity, status").in("status", ["planned", "active"]).gte("end_date", ubToday()),
    supabase.from("teachers").select("id, full_name, color").eq("is_active", true).order("full_name"),
    supabase.from("teacher_shifts").select("teacher_id, weekday, start_time, end_time").order("start_time"),
    supabase.from("rooms").select("id, name, capacity, branches(name)").order("name"),
    supabase.from("branches").select("id, name").order("name"),
  ]);
  const details = new Map(must(classes).map((c) => [c.id, c]));
  return {
    classes: slots.map((slot) => ({ ...slot, details: details.get(slot.id) })),
    teachers: must(teachers),
    /** Also those who no longer teach, for the classes still in their name. */
    names: new Map(names.map((t) => [t.id, t.full_name])),
    shifts: must(shifts),
    rooms: must(rooms),
    branches: must(branches),
  };
});
