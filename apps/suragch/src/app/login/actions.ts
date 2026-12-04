"use server";

import { clientIp, underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNext } from "@/lib/safe-next";

export type SignInState = { error?: string; email?: string };

const schema = z.object({
  email: z.email("Имэйл хаягаа зөв оруулна уу."),
  password: z.string().min(1, "Нууц үгээ оруулна уу.").max(200),
  next: z.string().max(500).optional(),
});

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "").slice(0, 200);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, email };

  // Supabase sees our server's address, not the visitor's, so brute-force limits are enforced here per visitor.
  const ip = await clientIp();
  const [perAccount, perAddress] = await Promise.all([
    underLimit("sign_in", `portal|${ip}|${parsed.data.email.toLowerCase()}`, 8, 900),
    underLimit("sign_in", `portal|ip|${ip}`, 60, 900),
  ]);
  if (!perAccount || !perAddress) return { error: "Хэт олон удаа оролдлоо. 15 минутын дараа дахин оролдоно уу.", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) return { error: "Имэйл эсвэл нууц үг буруу байна.", email };
  redirect(safeNext(parsed.data.next));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
