"use server";

import { Constants, ubToday } from "@eam/db";
import { refresh } from "next/cache";
import { z } from "zod";
import { MANAGERS, requireRole } from "@/lib/auth";
import { clashMessage } from "@/lib/clashes";
import { getSlots } from "@/lib/data/groups";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { groupSchema } from "@/lib/schemas";
import { createClient } from "@eam/server/supabase";

/**
 * Opens one or several classes with their lessons, all or none. The form sends them as JSON. A teacher or room that is already
 * taken at that time is refused, between the new classes too.
 */
export async function openClasses(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  let sent: unknown;
  try {
    sent = JSON.parse(String(fd.get("classes")));
  } catch {
    return { error: "Ангийн мэдээлэл дутуу байна." };
  }
  const parsed = z.array(groupSchema).min(1, "Нэг анги нэмнэ үү.").max(30, "Нэг удаад 30 хүртэл анги нээнэ.").safeParse(sent);
  if (!parsed.success) return invalid(parsed.error);
  const classes = parsed.data;

  const names = new Set(classes.map((c) => c.code.toLowerCase()));
  if (names.size !== classes.length) return { error: "Хоёр ангийн нэр ижил байна." };
  const slots = classes.map((c, i) => ({ ...c, id: `new-${i}` }));
  const taken = [...(await getSlots()), ...slots];
  const clash = slots.map((slot) => clashMessage(slot, taken)).find(Boolean);
  if (clash) return { error: clash };

  const supabase = await createClient();
  const today = ubToday();
  const { data, error } = await supabase.rpc("open_classes", {
    p_classes: classes.map((c) => ({ ...c, status: c.start_date <= today ? "active" : "planned" })),
  });
  if (error) return error.code === "23505" ? { error: "Ийм нэртэй анги аль хэдийн байна. Нэрийг өөрчилнө үү." } : failed(error);
  refresh();
  return { ok: true, message: `${data} анги нээлээ.` };
}

/** The class's lessons that have not happened yet follow it to a new teacher or room. */
async function moveFutureLessons(groupId: string, to: { teacher_id: string | null; room_id: string | null }) {
  const supabase = await createClient();
  return supabase.from("class_sessions").update(to).eq("group_id", groupId).eq("status", "scheduled").gt("starts_at", new Date().toISOString());
}

/** Gives a class its teacher and room from the allocation page. Only what changes is checked against the timetable. */
export async function assignClass(groupId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = z.object({ teacher_id: z.uuid().nullable(), room_id: z.uuid().nullable() }).safeParse({
    teacher_id: fd.get("teacher_id") || null,
    room_id: fd.get("room_id") || null,
  });
  if (!parsed.success) return invalid(parsed.error);
  const slots = await getSlots();
  const current = slots.find((slot) => slot.id === groupId);
  if (!current) return { error: "Анги олдсонгүй." };
  const { teacher_id, room_id } = parsed.data;
  const changed = { ...current, teacher_id: teacher_id === current.teacher_id ? null : teacher_id, room_id: room_id === current.room_id ? null : room_id };
  const clash = clashMessage(changed, slots);
  if (clash) return { error: clash };

  const supabase = await createClient();
  const { error } = await supabase.from("groups").update(parsed.data).eq("id", groupId);
  if (error) return failed(error);
  const future = await moveFutureLessons(groupId, parsed.data);
  if (future.error) return failed(future.error);
  refresh();
  return { ok: true, message: "Хадгаллаа." };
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

  const future = await moveFutureLessons(groupId, { teacher_id, room_id });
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
