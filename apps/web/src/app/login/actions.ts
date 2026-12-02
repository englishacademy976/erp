"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export type SignInState = { error?: string; email?: string };

const schema = z.object({
  email: z.email("Имэйл хаягаа зөв оруулна уу."),
  password: z.string().min(1, "Нууц үгээ оруулна уу."),
  next: z.string().optional(),
});

/** Only same-site paths, never `//host` or absolute URLs. */
const safeNext = (next?: string) => (next && next.startsWith("/") && !next.startsWith("//") ? next : "/");

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    return { error: error.code === "email_not_confirmed" ? "Имэйл хаяг баталгаажаагүй байна." : "Имэйл эсвэл нууц үг буруу байна.", email };
  }
  redirect(safeNext(parsed.data.next));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
