"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { ADMISSIONS, MANAGERS, requireRole, TEACHING } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { enrollmentSchema, examSchema, nullable, studentSchema } from "@/lib/schemas";
import { createClient } from "@eam/server/supabase";

export async function createStudent(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(ADMISSIONS);
  const parsed = studentSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.from("students").insert(parsed.data).select("id").single();
  if (error) return failed(error);
  redirect(`/students/${data.id}`);
}

export async function updateStudent(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(ADMISSIONS);
  const parsed = studentSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.from("students").update(nullable(parsed.data)).eq("id", id);
  if (error) return failed(error);
  redirect(`/students/${id}`);
}

export async function enrollStudent(studentId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = enrollmentSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  let tuition = parsed.data.tuition;
  if (tuition === undefined) {
    const { data: group } = await supabase.from("group_overview").select("price").eq("id", parsed.data.group_id).maybeSingle();
    tuition = group?.price ?? 0;
  }
  if (parsed.data.discount > tuition) return { error: "Хөнгөлөлт төлбөрөөс их байж болохгүй." };

  const { error } = await supabase.from("enrollments").insert({ ...parsed.data, tuition, student_id: studentId });
  if (error) return error.code === "23505" ? { error: "Суралцагч энэ ангид аль хэдийн бүртгэгдсэн байна." } : failed(error);
  await supabase.from("students").update({ status: "active" }).eq("id", studentId).neq("status", "active");
  refresh();
  return { ok: true, message: "Ангид бүртгэлээ." };
}

export async function setEnrollmentStatus(enrollmentId: string, status: "active" | "completed" | "dropped" | "transferred") {
  await requireRole(MANAGERS);
  const supabase = await createClient();
  const { error } = await supabase.from("enrollments").update({ status }).eq("id", enrollmentId);
  if (error) throw new Error(error.message);
  refresh();
}

export async function addExamResult(studentId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(TEACHING); // teachers may record results for their own students; RLS checks that
  const parsed = examSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.from("exam_results").insert({ ...parsed.data, student_id: studentId });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Оноог хадгаллаа." };
}
