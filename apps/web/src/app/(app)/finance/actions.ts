"use server";

import { refresh } from "next/cache";
import { requireRole, STAFF } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { expenseSchema, paymentSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

export async function recordPayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(STAFF);
  const parsed = paymentSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { data: enrollment } = await supabase.from("enrollments").select("student_id").eq("id", parsed.data.enrollment_id).maybeSingle();
  if (!enrollment) return { error: "Элсэлт олдсонгүй." };

  const { data: payment, error } = await supabase
    .from("payments")
    .insert({ ...parsed.data, student_id: enrollment.student_id, received_by: user.id })
    .select("receipt_no")
    .single();
  if (error) return failed(error);
  refresh();
  return { ok: true, message: `Төлбөр бүртгэгдлээ, баримт ${payment.receipt_no}.` };
}

export async function addExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(["admin", "accountant"]);
  const parsed = expenseSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").insert({ ...parsed.data, created_by: user.id });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Зардал бүртгэлээ." };
}

export async function deleteExpense(id: string) {
  await requireRole(["admin", "accountant"]);
  const supabase = await createClient();
  const { error } = await supabase.from("expenses").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}
