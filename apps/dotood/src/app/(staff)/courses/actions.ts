"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { MANAGERS, requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { courseSchema } from "@/lib/schemas";
import { createClient } from "@eam/server/supabase";

export async function createCourse(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const raw = formObject(fd);
  raw.is_active = true;
  const parsed = courseSchema.safeParse(raw);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { months, ...course } = parsed.data;
  const { error } = await supabase.from("courses").insert({ ...course, stages: [{ name: course.name.slice(0, 60), months }] });
  if (error) return error.code === "23505" ? { error: "Ийм кодтой хөтөлбөр байна." } : failed(error);
  refresh();
  return { ok: true, message: "Хөтөлбөр нэмлээ." };
}

const priceSchema = z.object({
  price: z.coerce.number().int().min(0, "Үнэ буруу байна."),
  is_active: z.boolean(),
});

/** Price changes apply to new enrolments only; existing enrolments keep the tuition they signed up for. */
export async function updateCourse(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = priceSchema.safeParse({ price: fd.get("price"), is_active: fd.get("is_active") === "on" });
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("courses").update(parsed.data).eq("id", id);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}
