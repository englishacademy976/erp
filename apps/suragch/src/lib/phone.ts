import "server-only";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { requirePortalUser } from "./auth";
import { firstIssue, phoneField, type FormState } from "./form";

/**
 * The signed-in student's own number, from the settings or the visit that asks for it. It is the record the office reads, so it
 * changes there at once. Null when it was saved.
 */
export async function saveOwnPhone(fd: FormData): Promise<FormState | null> {
  const user = await requirePortalUser();
  const parsed = phoneField.safeParse(fd.get("phone") ?? "");
  if (!parsed.success) return firstIssue(parsed.error);
  if (!(await underLimit("phone", user.id, 10, 3600))) return { error: "Хэт олон удаа сольлоо. Нэг цагийн дараа дахин оролдоно уу." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("portal_save_phone", { p_phone: parsed.data });
  if (error) return { error: "Хадгалж чадсангүй. Дахин оролдоно уу." };
  return null;
}
