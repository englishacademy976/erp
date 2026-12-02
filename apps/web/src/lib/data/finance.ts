import "server-only";
import { endOfMonth } from "@eam/db";
import { createClient } from "@/lib/supabase/server";
import { must, searchTerm } from "./util";

export async function getFinanceMonth(month: string) {
  const supabase = await createClient();
  const monthEnd = endOfMonth(month);
  const [summary, revenue, programs, payments, expenses] = await Promise.all([
    supabase.rpc("dashboard_summary").single(),
    supabase.rpc("revenue_by_month", { p_months: 12 }),
    supabase.rpc("revenue_by_program", { p_from: month, p_to: monthEnd }),
    supabase
      .from("payments")
      .select("id, amount, method, paid_on, receipt_no, note, students(id, code, first_name, last_name), enrollments(groups(code))")
      .gte("paid_on", month)
      .lte("paid_on", monthEnd)
      .order("paid_on", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(1000),
    supabase
      .from("expenses")
      .select("id, category, amount, spent_on, description, branches(name)")
      .gte("spent_on", month)
      .lte("spent_on", monthEnd)
      .order("spent_on", { ascending: false }),
  ]);
  return {
    summary: must(summary),
    revenue: must(revenue),
    programs: must(programs),
    payments: must(payments),
    expenses: must(expenses),
  };
}

export async function getDebtors(q?: string) {
  const supabase = await createClient();
  let query = supabase.from("student_balances").select("*").gt("balance", 0).order("balance", { ascending: false }).limit(500);
  const term = searchTerm(q);
  if (term) query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,phone.ilike.%${term}%,code.ilike.%${term}%`);
  return must(await query);
}

/** Students matching a search, for picking who paid. */
export async function findStudents(q?: string) {
  const supabase = await createClient();
  const term = searchTerm(q);
  if (!term) return [];
  return must(
    await supabase
      .from("student_directory")
      .select("id, code, first_name, last_name, phone, balance, active_groups")
      .or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,phone.ilike.%${term}%,code.ilike.%${term}%`)
      .order("balance", { ascending: false })
      .limit(15),
  );
}

/** A student's enrolments with what is still owed, newest first. */
export async function getPayableEnrollments(studentId: string) {
  const supabase = await createClient();
  const [student, enrollments, balances] = await Promise.all([
    supabase.from("students").select("id, code, first_name, last_name, phone").eq("id", studentId).maybeSingle(),
    supabase.from("enrollments").select("id, status, groups(code, courses(name))").eq("student_id", studentId).order("enrolled_on", { ascending: false }),
    supabase.from("enrollment_balances").select("enrollment_id, due, paid, balance").eq("student_id", studentId),
  ]);
  const byId = new Map(must(balances).map((b) => [b.enrollment_id ?? "", b]));
  return {
    student: must(student),
    enrollments: must(enrollments).map((e) => ({ ...e, balance: byId.get(e.id) })),
  };
}
