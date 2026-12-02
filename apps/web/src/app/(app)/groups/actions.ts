"use server";

import { Constants } from "@eam/db";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MANAGERS, requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { groupSchema } from "@/lib/schemas";
import { createClient } from "@/lib/supabase/server";

/** Creates the class and its whole lesson calendar in one go. */
export async function createGroup(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const raw = formObject(fd);
  raw.weekdays = fd.getAll("weekdays").map(String);
  const parsed = groupSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { data, error } = await supabase.from("groups").insert(parsed.data).select("id").single();
  if (error) return error.code === "23505" ? { error: "Ийм кодтой анги аль хэдийн байна." } : failed(error);

  const generated = await supabase.rpc("generate_group_sessions", { p_group_id: data.id });
  if (generated.error) return failed(generated.error);
  redirect(`/groups/${data.id}`);
}

const detailsSchema = z.object({
  teacher_id: z.uuid().optional(),
  room_id: z.uuid().optional(),
  capacity: z.coerce.number().int().min(1).max(60),
  status: z.enum(Constants.public.Enums.group_status),
});

/** Changes teacher, room, capacity or status. A new teacher or room also applies to lessons that have not happened yet. */
export async function updateGroupDetails(groupId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = detailsSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createClient();
  const { teacher_id = null, room_id = null, capacity, status } = parsed.data;
  const { error } = await supabase.from("groups").update({ teacher_id, room_id, capacity, status }).eq("id", groupId);
  if (error) return failed(error);

  const future = await supabase
    .from("class_sessions")
    .update({ teacher_id, room_id })
    .eq("group_id", groupId)
    .eq("status", "scheduled")
    .gt("starts_at", new Date().toISOString());
  if (future.error) return failed(future.error);
  refresh();
  return { ok: true, message: "Хадгаллаа. Ирээдүйн хичээлүүдэд мөн шинэчлэгдлээ." };
}

export async function regenerateSessions(groupId: string) {
  await requireRole(MANAGERS);
  const supabase = await createClient();
  const { error } = await supabase.rpc("generate_group_sessions", { p_group_id: groupId });
  if (error) throw new Error(error.message);
  refresh();
}
