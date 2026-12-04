// Public Supabase settings. The publishable key is safe in the browser; the legacy anon key is accepted as a fallback.
// Never add a secret here: this module is imported by the proxy and may end up in client bundles.
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const isSupabaseConfigured = Boolean(supabaseUrl && supabasePublishableKey);

/**
 * The session cookie is httpOnly: neither app has a browser Supabase client, so page scripts never need it, and an
 * injected script could not steal the refresh token. Each app sets it on its own host only (never a parent domain).
 */
export const sessionCookieOptions = {
  /** Set in an app's next.config.ts; Supabase's own name otherwise. */
  name: process.env.SESSION_COOKIE,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
} as const;
