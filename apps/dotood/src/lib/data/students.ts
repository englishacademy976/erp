import "server-only";
import type { Enums } from "@eam/db";
import { cache } from "react";
import { createClient } from "@eam/server/supabase";
import { withTeacherNames } from "./teachers";
import { must, pageRange, searchTerm } from "./util";

export type StudentFilters = {
  q?: string;
  status?: Enums<"student_status">;
  level?: Enums<"cefr_level">;
  program?: Enums<"program_type">;
  page: number;
};

export async function listStudents(filters: StudentFilters) {
  const supabase = await createClient();
  const [from, to] = pageRange(filters.page);
  let query = supabase.from("student_directory").select("*", { count: "exact" }).order("created_at", { ascending: false }).range(from, to);

  const term = searchTerm(filters.q);
  if (term) query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,phone.ilike.%${term}%,code.ilike.%${term}%`);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.level) query = query.eq("level", filters.level);
  if (filters.program) query = query.contains("programs", [filters.program]);

  const { data, error, count } = await query;
  return { students: must({ data, error }), total: count ?? 0 };
}

/** One student with everything the detail view shows. Cached per request so a dialog title and body share it. */
export const getStudent = cache(async (id: string) => {
  const supabase = await createClient();
  const [student, enrollments, balances, payments, exams, attendance] = await Promise.all([
    supabase.from("students").select("*, branches(name)").eq("id", id).maybeSingle(),
    supabase
      .from("enrollments")
      .select(
        "id, status, enrolled_on, tuition, discount, groups(id, code, status, start_date, end_date, teacher_id, courses(name, program), teachers(full_name))",
      )
      .eq("student_id", id)
      .order("enrolled_on", { ascending: false }),
    supabase.from("enrollment_balances").select("enrollment_id, due, paid, balance").eq("student_id", id),
    supabase
      .from("payments")
      .select("id, amount, method, paid_on, receipt_no, note, enrollments(groups(code))")
      .eq("student_id", id)
      .order("paid_on", { ascending: false }),
    supabase.from("exam_results").select("*").eq("student_id", id).order("taken_on"),
    supabase.from("attendance").select("status, class_sessions(group_id)").eq("student_id", id),
  ]);

  const s = must(student);
  if (!s) return null;

  const groups = await withTeacherNames(must(enrollments).flatMap((e) => (e.groups ? [e.groups] : [])));
  const groupById = new Map(groups.map((g) => [g.id, g]));
  const balanceByEnrollment = new Map(must(balances).map((b) => [b.enrollment_id ?? "", b]));
  const attendanceByGroup = new Map<string, { total: number; attended: number }>();
  for (const a of must(attendance)) {
    const groupId = a.class_sessions?.group_id;
    if (!groupId) continue;
    const entry = attendanceByGroup.get(groupId) ?? { total: 0, attended: 0 };
    entry.total += 1;
    if (a.status === "present" || a.status === "late") entry.attended += 1;
    attendanceByGroup.set(groupId, entry);
  }

  return {
    student: s,
    enrollments: must(enrollments).map((e) => ({
      ...e,
      groups: e.groups ? (groupById.get(e.groups.id) ?? e.groups) : null,
      balance: balanceByEnrollment.get(e.id),
      attendance: e.groups ? attendanceByGroup.get(e.groups.id) : undefined,
    })),
    payments: must(payments),
    exams: must(exams),
  };
});

/** Groups a student can still join: running or upcoming. */
export async function getOpenGroups() {
  const supabase = await createClient();
  return must(
    await supabase
      .from("group_overview")
      .select("id, code, course_name, price, enrolled, capacity, start_date, status")
      .in("status", ["active", "planned"])
      .order("start_date"),
  );
}

export async function getBranches() {
  const supabase = await createClient();
  return must(await supabase.from("branches").select("id, name").order("name"));
}
