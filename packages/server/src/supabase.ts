import "server-only";
import type { Database } from "@eam/db";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import { sessionCookieOptions, supabasePublishableKey, supabaseUrl } from "./env";

/** A Supabase client acting as the signed-in user, so RLS applies. Create one per request. */
export async function createClient() {
  // auth-js reads the clock (session expiry) as soon as it loads the session. Wait for the real request so that
  // runtime prefetching never evaluates it, which Next.js flags as an unstable `Date.now()` during prerender.
  await connection();
  const cookieStore = await cookies();
  return createServerClient<Database>(supabaseUrl, supabasePublishableKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot set cookies. The proxy refreshes the session, so this is safe to ignore.
        }
      },
    },
  });
}
