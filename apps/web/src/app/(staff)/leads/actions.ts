"use server";

import { Constants } from "@eam/db";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ADMISSIONS, requireRole } from "@/lib/auth";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";
import { leadSchema } from "@/lib/schemas";
import { createClient } from "@eam/server/supabase";

export async function createLead(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ADMISSIONS);
  const parsed = leadSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.from("leads").insert({ ...parsed.data, assigned_to: user.id });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Хүсэлт нэмлээ." };
}

const stageSchema = z.object({
  stage: z.enum(Constants.public.Enums.lead_stage),
  placement_level: z.enum(Constants.public.Enums.cefr_level).optional(),
  next_follow_up: z.iso.date().optional(),
});

export async function updateLead(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(ADMISSIONS);
  const parsed = stageSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { stage, placement_level = null, next_follow_up = null } = parsed.data;
  const { error } = await supabase.from("leads").update({ stage, placement_level, next_follow_up }).eq("id", id);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: "Шинэчиллээ." };
}

/** Turns an admissions lead into a student record and opens it, ready to be enrolled in a class. */
export async function convertLead(id: string) {
  await requireRole(ADMISSIONS);
  const supabase = await createClient();
  const { data: lead, error } = await supabase.from("leads").select("*").eq("id", id).single();
  if (error) throw new Error(error.message);
  if (lead.student_id) redirect(`/students/${lead.student_id}`);

  const [lastName, ...rest] = lead.full_name.trim().split(/\s+/);
  const { data: student, error: insertError } = await supabase
    .from("students")
    .insert({
      last_name: rest.length ? lastName : "",
      first_name: rest.length ? rest.join(" ") : lastName,
      phone: lead.phone,
      email: lead.email,
      level: lead.placement_level,
      source: lead.source,
      notes: lead.note,
    })
    .select("id")
    .single();
  if (insertError) throw new Error(insertError.message);

  await supabase.from("leads").update({ stage: "enrolled", student_id: student.id, next_follow_up: null }).eq("id", id);
  redirect(`/students/${student.id}`);
}
