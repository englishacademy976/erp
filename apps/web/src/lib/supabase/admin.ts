import "server-only";
import type { Database } from "@eam/db";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/env";

/**
 * Service-role client. It bypasses RLS, so only use it after `requireRole("admin")`, for user management.
 * Never import it from a Client Component.
 */
export function createAdminClient() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createClient<Database>(supabaseUrl, secret, { auth: { autoRefreshToken: false, persistSession: false } });
}
