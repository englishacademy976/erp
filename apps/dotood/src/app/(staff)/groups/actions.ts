"use server";

import { courseStages, stagePlan } from "@eam/core";
import { Constants, ubToday } from "@eam/db";
import { refresh } from "next/cache";
import { z } from "zod";
import { MANAGERS, requireRole } from "@/lib/auth";
import { clashMessage, timeAfter } from "@/lib/clashes";
import { getSlots } from "@/lib/data/groups";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { newClassesSchema } from "@/lib/schemas";
import { createClient } from "@eam/server/supabase";

/**
 * Opens one or several classes of a course, all or none. The office gives only the first day: the course's stages say when each
 * stage, and the class, ends. A teacher who is already in class at that time is refused, between the new classes too.
 */
export async function openClasses(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  let classes: unknown;
  try {
    classes = JSON.parse(String(fd.get("classes")));
  } catch {
    return { error: "Ангийн мэдээлэл дутуу байна." };
  }
  const parsed = newClassesSchema.safeParse({ ...formObject(fd), classes });
  if (!parsed.success) return invalid(parsed.error);
  const { course_id, start_date, minutes, capacity } = parsed.data;

  const supabase = await createClient();
  const { data: course } = await supabase.from("courses").select("stages").eq("id", course_id).eq("is_active", true).maybeSingle();
  const plan = stagePlan(courseStages(course?.stages), start_date);
  if (!plan.length) return { error: "Хөтөлбөр сонгоно уу." };

  const opened = parsed.data.classes.map((c) => ({
    code: c.code,
    course_id,
    start_date,
    end_date: plan[plan.length - 1].end_date,
    weekdays: c.weekdays,
    start_time: c.start_time,
    end_time: timeAfter(c.start_time, minutes),
    capacity,
    status: start_date <= ubToday() ? "active" : "planned",
    stages: plan.map(({ name, start_date, end_date }, i) => ({ name, start_date, end_date, teacher_id: c.teachers[i] ?? null })),
  }));
  if (opened.some((c) => c.end_time >= "24:00")) return { error: "Хичээл шөнө дундаас өмнө дуусах ёстой." };
  if (new Set(opened.map((c) => c.code.toLowerCase())).size !== opened.length) return { error: "Хоёр ангийн нэр ижил байна." };
  const slots = opened.flatMap((c, i) => c.stages.map((stage, j) => ({ ...c, ...stage, id: `new-${i}-${j}` })));
  const taken = [...(await getSlots()), ...slots];
  const clash = slots.map((slot) => clashMessage(slot, taken)).find(Boolean);
  if (clash) return { error: clash };

  const { data, error } = await supabase.rpc("open_classes", { p_classes: opened });
  if (error) return error.code === "23505" ? { error: "Ийм нэртэй анги аль хэдийн байна. Нэрийг өөрчилнө үү." } : failed(error);
  refresh();
  return { ok: true, message: `${data} анги нээлээ.` };
}

/** Gives one stage of a class to a teacher, with its lessons that have not happened yet. */
export async function assignStage(groupId: string, position: number, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const teacher = z
    .uuid()
    .nullable()
    .safeParse(fd.get("teacher_id") || null);
  if (!teacher.success || !z.uuid().safeParse(groupId).success) return { error: "Багш сонгоно уу." };
  const slots = await getSlots();
  const slot = slots.find((s) => s.id === `${groupId}:${position}`);
  if (!slot) return { error: "Анги олдсонгүй." };
  const clash = clashMessage({ ...slot, teacher_id: teacher.data }, slots);
  if (clash) return { error: clash };

  const supabase = await createClient();
  // A null teacher takes the stage back; the generated type only knows strings.
  const { error } = await supabase.rpc("assign_stage", { p_group: groupId, p_position: position, p_teacher: teacher.data as string });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}

const detailsSchema = z.object({
  capacity: z.coerce.number().int().min(1).max(60),
  status: z.enum(Constants.public.Enums.group_status),
});

/** The class's seats and status. Its teachers are given on the allocation page. */
export async function updateGroupDetails(groupId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = detailsSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("groups").update(parsed.data).eq("id", groupId);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}

export async function regenerateSessions(groupId: string) {
  await requireRole(MANAGERS);
  const supabase = await createClient();
  const { error } = await supabase.rpc("generate_group_sessions", { p_group_id: groupId });
  if (error) throw new Error(error.message);
  refresh();
}
