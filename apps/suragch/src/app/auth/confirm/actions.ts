"use server";

import { reportError } from "@eam/server/errors";
import { createClient } from "@eam/server/supabase";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { LINK_TYPES } from "./link-types";

const schema = z.object({ token_hash: z.string().min(10).max(200), type: z.enum(LINK_TYPES) });

/** Spends the one-time token on a button press, so chat link previews cannot use it up first. */
export async function confirmLink(formData: FormData) {
  const parsed = schema.safeParse({ token_hash: formData.get("token_hash"), type: formData.get("type") });
  if (!parsed.success) redirect("/login?error=link");
  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type: parsed.data.type, token_hash: parsed.data.token_hash });
  if (error) {
    // Expired or reused links are normal; anything else is worth a look in the engineer's console.
    after(() => reportError({ app: "portal", kind: "action", route: "/auth/confirm", message: `verifyOtp failed: ${error.code ?? ""} ${error.message}` }));
    redirect("/login?error=link");
  }
  redirect("/welcome");
}
