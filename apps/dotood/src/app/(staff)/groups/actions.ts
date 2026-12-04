"use server";

import { courseStages, stagePlan } from "@eam/core";
import { Constants, ubToday } from "@eam/db";
import { refresh } from "next/cache";
import { z } from "zod";
import { isManager, MANAGERS, requireRole, TEACHING } from "@/lib/auth";
import { timeAfter } from "@/lib/clashes";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { newClassesSchema } from "@/lib/schemas";
import { createClient } from "@eam/server/supabase";

/**
 * Opens one or several classes of a course, all or none. The office gives only the first day: the course's stages say when each
 * stage, and the class, ends. Teachers open their own classes the same way; the database checks whose they are and that nobody
 * is in two classes at once.
 */
export async function openClasses(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(TEACHING);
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

  const supabase = await createClient();
  // A null teacher takes the stage back; the generated type only knows strings.
  const { error } = await supabase.rpc("assign_stage", { p_group: groupId, p_position: position, p_teacher: teacher.data as string });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}

const classSchema = z.object({
  code: z.string({ error: "Ангидаа нэр өгнө үү." }).min(1, "Ангидаа нэр өгнө үү.").max(40),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1, "Хичээллэх гарагаа сонгоно уу."),
  start_time: z.string().regex(/^[0-2][0-9]:[0-5][0-9]$/, "Эхлэх цаг оруулна уу."),
  minutes: z.coerce.number().int().min(30).max(300),
});
const officeSchema = z.object({ capacity: z.coerce.number().int().min(1).max(60), status: z.enum(Constants.public.Enums.group_status) });

/**
 * A class's name, days and time, changed by its own teacher or the office (update_class checks which, and moves the lessons to come).
 * The office also sets the seats and status here; teachers are given on the allocation page.
 */
export async function updateClass(groupId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(TEACHING);
  let weekdays: unknown;
  try {
    weekdays = JSON.parse(String(fd.get("weekdays")));
  } catch {
    return { error: "Хичээллэх гарагаа сонгоно уу." };
  }
  const parsed = classSchema.safeParse({ ...formObject(fd), weekdays });
  if (!parsed.success) return invalid(parsed.error);
  const { code, start_time, minutes } = parsed.data;
  const end = timeAfter(start_time, minutes);
  if (end >= "24:00") return { error: "Хичээл шөнө дундаас өмнө дуусах ёстой." };

  const supabase = await createClient();
  if (isManager(me.role)) {
    const office = officeSchema.safeParse(formObject(fd));
    if (!office.success) return invalid(office.error);
    const { error } = await supabase.from("groups").update(office.data).eq("id", groupId);
    if (error) return failed(error);
  }
  const { error } = await supabase.rpc("update_class", {
    p_group: groupId,
    p_code: code,
    p_weekdays: parsed.data.weekdays,
    p_start_time: start_time,
    p_end_time: end,
  });
  if (error) return error.code === "23505" ? { error: "Ийм нэртэй анги аль хэдийн байна." } : failed(error);
  refresh();
  return { ok: true, message: "Хадгаллаа. Цаашдын хичээлүүд шинэ хуваариараа орно." };
}

export async function regenerateSessions(groupId: string) {
  await requireRole(MANAGERS);
  const supabase = await createClient();
  const { error } = await supabase.rpc("generate_group_sessions", { p_group_id: groupId });
  if (error) throw new Error(error.message);
  refresh();
}
