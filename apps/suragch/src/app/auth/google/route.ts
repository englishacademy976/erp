import { createClient } from "@eam/server/supabase";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";

/**
 * The "sign in with Google" button. It is a link, not a form, because the CSP lets forms post only to this site.
 * The PKCE verifier stays in an httpOnly cookie, so only the browser that started here can finish in /auth/callback.
 */
export async function GET(request: NextRequest) {
  const callback = new URL("/auth/callback", request.nextUrl.origin);
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (next !== "/") callback.searchParams.set("next", next);

  const supabase = await createClient();
  const { data } = await supabase.auth.signInWithOAuth({
    provider: "google",
    // Classroom computers are shared, so Google always asks which account to use.
    options: { redirectTo: callback.href, queryParams: { prompt: "select_account" } },
  });
  return NextResponse.redirect(data.url ?? new URL("/login?error=google", request.url));
}
