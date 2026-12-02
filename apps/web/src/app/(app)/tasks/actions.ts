"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";

const taskSchema = z.object({
  title: z.string({ error: "Юу хийхийг бичнэ үү." }).min(1, "Юу хийхийг бичнэ үү.").max(300),
  due_date: z.iso.date("Огноо буруу байна.").optional(),
  assigned_to: z.uuid().optional(),
});

export async function createTask(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = taskSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert(parsed.data);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Даалгавар нэмлээ." };
}

/** Ticks a task off (or back on). RLS limits this to the task's owner, assignee or an admin. */
export async function setTaskDone(id: string, done: boolean) {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ done, done_at: done ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}

export async function deleteTask(id: string) {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").delete().eq("id", id);
  if (error) throw new Error(error.message);
  refresh();
}
