"use server";

import { createClient } from "@eam/server/supabase";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePortalUser } from "@/lib/auth";
import { firstIssue, type FormState } from "@/lib/form";

const name = (message: string) => z.string().trim().min(1, message).max(80);
const schema = z.object({
  last_name: name("Овгоо бичнэ үү."),
  first_name: name("Нэрээ бичнэ үү."),
  age: z.coerce.number("Насаа сонгоно уу.").int().min(4, "Насаа сонгоно уу.").max(99),
  gender: z.enum(["male", "female"], "Хүйсээ сонгоно уу."),
});

/** A student says who they are, on their first visit. The database takes it once; the office corrects it afterwards. */
export async function saveDetails(_: FormState, fd: FormData): Promise<FormState> {
  await requirePortalUser();
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return firstIssue(parsed.error);
  const { last_name, first_name, age, gender } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("portal_save_details", { p_last_name: last_name, p_first_name: first_name, p_age: age, p_gender: gender });
  // 23505: already given, from another tab or device.
  if (error && error.code !== "23505") return { error: "Хадгалж чадсангүй. Дахин оролдоно уу." };
  redirect("/");
}
