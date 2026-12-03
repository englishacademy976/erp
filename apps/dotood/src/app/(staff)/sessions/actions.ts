"use server";

import { Constants } from "@eam/db";
import { refresh } from "next/cache";
import { z } from "zod";
import { MANAGERS, requireRole, TEACHING } from "@/lib/auth";
import { failed, type ActionState } from "@/lib/forms";
import { createClient } from "@eam/server/supabase";

const statusSchema = z.enum(Constants.public.Enums.attendance_status);

/**
 * Saves the register for one lesson: one `att:<studentId>` radio per student, plus the topic.
 * Saving marks the lesson as taught. RLS lets teachers do this only for their own lessons.
 */
export async function saveAttendance(sessionId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(TEACHING);
  const rows: { session_id: string; student_id: string; status: z.infer<typeof statusSchema> }[] = [];
  for (const [key, value] of fd.entries()) {
    if (!key.startsWith("att:")) continue;
    const status = statusSchema.safeParse(value);
    const studentId = key.slice(4);
    if (status.success && z.uuid().safeParse(studentId).success) rows.push({ session_id: sessionId, student_id: studentId, status: status.data });
  }
  const topic =
    String(fd.get("topic") ?? "")
      .trim()
      .slice(0, 300) || null;

  const supabase = await createClient();
  if (rows.length) {
    const { error } = await supabase.from("attendance").upsert(rows.map((r) => ({ ...r, marked_at: new Date().toISOString() })));
    if (error) return failed(error);
  }
  const { error } = await supabase.from("class_sessions").update({ topic, status: "completed" }).eq("id", sessionId);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: `Ирцийг хадгаллаа (${rows.length} суралцагч).` };
}

export async function setSessionStatus(sessionId: string, status: "scheduled" | "cancelled") {
  await requireRole(MANAGERS);
  const supabase = await createClient();
  const { error } = await supabase.from("class_sessions").update({ status }).eq("id", sessionId);
  if (error) throw new Error(error.message);
  refresh();
}

/** Records who actually taught the lesson (cover). Their hours count, not the group's usual teacher. */
export async function setSessionTeacher(sessionId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const teacherId = z.uuid().safeParse(fd.get("teacher_id"));
  if (!teacherId.success) return { error: "Багш сонгоно уу." };
  const supabase = await createClient();
  const { error } = await supabase.from("class_sessions").update({ teacher_id: teacherId.data }).eq("id", sessionId);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Орлон заах багшийг хадгаллаа." };
}
