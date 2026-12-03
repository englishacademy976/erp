"use server";

import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole, TEACHING } from "@/lib/auth";
import { failed, invalid, type ActionState } from "@/lib/forms";

const schema = z.object({
  points: z.coerce.number().int().min(1, "1-20 XP").max(20, "Нэг удаад 20 XP хүртэл"),
  note: z.string({ error: "Юуны төлөө өгч буйгаа бичнэ үү." }).trim().min(2, "Юуны төлөө өгч буйгаа бичнэ үү.").max(200),
});

/** A teacher (or the office) rewards a student. award_xp() checks it is their student and caps the points per day. */
export async function awardXp(studentId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(TEACHING);
  if (!z.uuid().safeParse(studentId).success) return { error: "Суралцагч олдсонгүй." };
  const parsed = schema.safeParse({ points: fd.get("points"), note: fd.get("note") });
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("award_xp", { p_student: studentId, p_points: parsed.data.points, p_note: parsed.data.note });
  if (error) {
    if (error.code === "22023") return { error: "Нэг удаад 1-20 XP, нэг сурагчид өдөрт 50 XP хүртэл өгнө." };
    if (error.code === "42501") return { error: "Зөвхөн өөрийн ангийн сурагчид XP өгнө." };
    return failed(error);
  }
  refresh();
  return { ok: true, message: `+${parsed.data.points} XP өглөө. Нийт ${data} XP.` };
}
