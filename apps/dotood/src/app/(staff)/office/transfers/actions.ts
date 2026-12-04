"use server";

import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { MANAGERS, requireRole } from "@/lib/auth";
import { failed, invalid, type ActionState } from "@/lib/forms";

const schema = z.object({
  students: z.array(z.uuid()).min(1, "Сурагчаа сонгоно уу.").max(60),
  from: z.uuid("Аль ангиас шилжихийг сонгоно уу."),
  to: z.uuid("Аль анги руу шилжихийг сонгоно уу."),
});

/** Moves students to another class at once. Their tuition and payments go with them (transfer_students). */
export async function transferStudents(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(MANAGERS);
  const parsed = schema.safeParse({ students: fd.getAll("student"), from: fd.get("from"), to: fd.get("to") });
  if (!parsed.success) return invalid(parsed.error);
  const { students, from, to } = parsed.data;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("transfer_students", { p_students: students, p_from: from, p_to: to });
  if (error?.code === "23514") return { error: "Очих ангид хангалттай суудал алга." };
  if (error?.code === "23505") return { error: "Сурагч аль хэдийн шилжсэн эсвэл тэр ангид байна. Хуудсаа шинэчилнэ үү." };
  if (error) return failed(error);
  refresh();
  return { ok: true, message: `${data} сурагчийг шилжүүллээ.` };
}
