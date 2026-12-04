"use server";

import { isPortalRole } from "@eam/core";
import { clientIp, underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { redirect } from "next/navigation";
import { z } from "zod";

export type SignInState = { error?: string; email?: string };

const schema = z.object({
  email: z.email("Имэйл хаягаа зөв оруулна уу."),
  password: z.string().min(1, "Нууц үгээ оруулна уу.").max(200),
  next: z.string().max(500).optional(),
});

/**
 * Only a path on this site. Parsing with the URL API catches tricks a prefix check misses, such as `/\evil.com`,
 * which browsers treat as `//evil.com`.
 */
function safeNext(next?: string) {
  if (!next) return "/";
  try {
    const url = new URL(next, "http://local.invalid");
    // "/.//evil.com" resolves to the path "//evil.com", which a browser reads as another site.
    if (url.origin !== "http://local.invalid" || url.pathname.startsWith("//")) return "/";
    return `${url.pathname}${url.search}`;
  } catch {
    return "/";
  }
}

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  const email = String(formData.get("email") ?? "").slice(0, 200);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message, email };

  // Supabase sees our server's address, not the visitor's, so brute-force limits are enforced here per visitor.
  const ip = await clientIp();
  const [perAccount, perAddress] = await Promise.all([
    underLimit("sign_in", `${ip}|${parsed.data.email.toLowerCase()}`, 8, 900),
    underLimit("sign_in", `ip|${ip}`, 40, 900),
  ]);
  if (!perAccount || !perAddress) return { error: "Хэт олон удаа оролдлоо. 15 минутын дараа дахин оролдоно уу.", email };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: parsed.data.email, password: parsed.data.password });
  if (error) {
    return { error: error.code === "email_not_confirmed" ? "Имэйл хаяг баталгаажаагүй байна." : "Имэйл эсвэл нууц үг буруу байна.", email };
  }
  // A student's account gets the same answer as a wrong password: students must not learn about this site.
  if (isPortalRole(data.user.app_metadata.role)) {
    await supabase.auth.signOut({ scope: "local" });
    return { error: "Имэйл эсвэл нууц үг буруу байна.", email };
  }
  redirect(safeNext(parsed.data.next));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
