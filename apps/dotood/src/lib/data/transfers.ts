import "server-only";
import { addDays, fullName, isoWeekday, ubInstant, ubToday } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { getTeacherNames } from "./teachers";
import { must } from "./util";

/** The first lesson still to come, as a date: what a student who moves today turns up to. */
function nextLesson(c: { weekdays: number[]; start_time: string; start_date: string }, now: number) {
  const today = ubToday();
  const from = c.start_date > today ? c.start_date : today;
  for (let i = 0; i < 8; i++) {
    const day = addDays(from, i);
    if (c.weekdays.includes(isoWeekday(day)) && ubInstant(day, c.start_time.slice(0, 5)).getTime() > now) return day;
  }
  return null;
}

/** Every current class with its students and free seats, and the latest transfers. */
export async function getTransferBoard() {
  const supabase = await createClient();
  const [classes, names, recent] = await Promise.all([
    supabase
      .from("groups")
      .select(
        `id, code, capacity, teacher_id, weekdays, start_time, end_time, start_date, courses(name),
        enrollments(students(id, code, first_name, last_name))`,
      )
      .eq("enrollments.status", "active")
      .in("status", ["planned", "active"])
      .gte("end_date", ubToday())
      .order("code"),
    getTeacherNames(),
    supabase
      .from("transfers")
      .select("id, moved_at, students(first_name, last_name), from:groups!transfers_from_group_fkey(code), to:groups!transfers_to_group_fkey(code)")
      .order("moved_at", { ascending: false })
      .limit(12),
  ]);
  const now = Date.now();
  const teacher = new Map(names.map((t) => [t.id, t.full_name]));
  return {
    classes: must(classes).map((c) => {
      const students = c.enrollments
        .flatMap((e) => (e.students ? [{ id: e.students.id, name: fullName(e.students), code: e.students.code }] : []))
        .toSorted((a, b) => a.name.localeCompare(b.name));
      return {
        id: c.id,
        code: c.code,
        course: c.courses?.name ?? "",
        teacher: teacher.get(c.teacher_id ?? "") ?? "Багшгүй",
        weekdays: c.weekdays,
        start: c.start_time.slice(0, 5),
        end: c.end_time.slice(0, 5),
        next: nextLesson(c, now),
        seats: Math.max(c.capacity - students.length, 0),
        students,
      };
    }),
    recent: must(recent),
  };
}

export type TransferClass = Awaited<ReturnType<typeof getTransferBoard>>["classes"][number];
