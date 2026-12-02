"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { MANAGERS, requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { nullable, shiftSchema, teacherSchema, workLogSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

function teacherInput(fd: FormData) {
  const raw = formObject(fd);
  raw.specialties = fd.getAll("specialties").map(String);
  raw.is_active = fd.get("is_active") === "on";
  return teacherSchema.safeParse(raw);
}

export async function createTeacher(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = teacherInput(fd);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.from("teachers").insert(parsed.data).select("id").single();
  if (error) return failed(error);
  redirect(`/teachers/${data.id}`);
}

export async function updateTeacher(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = teacherInput(fd);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("teachers").update(nullable(parsed.data)).eq("id", id);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Багшийн мэдээллийг хадгаллаа." };
}

export async function addShift(teacherId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = shiftSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("teacher_shifts").insert({ ...parsed.data, teacher_id: teacherId });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Ажлын цаг нэмлээ." };
}

export async function deleteShift(shiftId: string) {
  await requireRole(MANAGERS);
  const supabase = await createClient();
  const { error } = await supabase.from("teacher_shifts").delete().eq("id", shiftId);
  if (error) throw new Error(error.message);
  refresh();
}

export async function addWorkLog(teacherId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = workLogSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("teacher_work_logs").insert({ ...parsed.data, teacher_id: teacherId });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Нэмэлт цаг бүртгэлээ." };
}

export async function deleteWorkLog(logId: string) {
  await requireRole(MANAGERS);
  const supabase = await createClient();
  const { error } = await supabase.from("teacher_work_logs").delete().eq("id", logId);
  if (error) throw new Error(error.message);
  refresh();
}
