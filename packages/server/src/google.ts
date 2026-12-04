import "server-only";
import { after, NextResponse, type NextRequest } from "next/server";
import { reportError, type AppName } from "./errors";
import { clientIp, underLimit } from "./rate-limit";
import { createClient } from "./supabase";

// The "Sign in with Google" button of both apps: each has an /auth/google and an /auth/callback route that call these.

/** Sign-ups are off, so Supabase refuses a Google account nobody has registered, and one that has been closed. */
const REFUSED = new Set(["signup_disabled", "user_banned", "email_exists", "provider_email_needs_verification"]);

/** Where to go after signing in: only a path on this site (the URL API also catches `/\evil.com`). */
function safeNext(next: string | null) {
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

/**
 * GET /auth/google: the button. It is a link, not a form, because the CSP lets forms post only to this site.
 * The PKCE verifier stays in an httpOnly cookie, so only the browser that started here can finish in /auth/callback.
 */
export async function startGoogleSignIn(request: NextRequest) {
  const callback = new URL("/auth/callback", request.nextUrl.origin);
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  if (next !== "/") callback.searchParams.set("next", next);

  const supabase = await createClient();
  const { data } = await supabase.auth.signInWithOAuth({
    provider: "google",
    // Classroom and reception computers are shared, so Google always asks which account to use.
    options: { redirectTo: callback.href, queryParams: { prompt: "select_account" } },
  });
  return NextResponse.redirect(data.url ?? new URL("/login?error=google", request.url));
}

/**
 * GET /auth/callback: where Google sends people back. Their account must already exist: nothing here creates one.
 * `belongs` says whether a role is this app's; the other app's accounts get the same answer as an unregistered one.
 */
export async function finishGoogleSignIn(app: AppName, request: NextRequest, belongs: (role: unknown) => boolean) {
  const params = request.nextUrl.searchParams;
  const toLogin = (error?: "unregistered" | "google") => NextResponse.redirect(new URL(error ? `/login?error=${error}` : "/login", request.url));
  const report = (message: string) => after(() => reportError({ app, kind: "action", route: "/auth/callback", message }));

  const code = params.get("code");
  if (!code) {
    const reason = params.get("error_code");
    if (reason && REFUSED.has(reason)) return toLogin("unregistered");
    // Pressing "Cancel" at Google.
    if (params.get("error") === "access_denied") return toLogin();
    report(`Google sign-in failed: ${reason ?? "no code"}`);
    return toLogin("google");
  }

  // A whole class or office may sign in from one address, so the limit is high; Google has already checked the person.
  if (!(await underLimit("sign_in", `${app}|google|${await clientIp()}`, 200, 900))) return toLogin("google");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    report(`exchangeCodeForSession failed: ${error.code ?? ""} ${error.message}`);
    return toLogin("google");
  }
  if (!belongs(data.user.app_metadata.role)) {
    await supabase.auth.signOut({ scope: "local" });
    return toLogin("unregistered");
  }
  // The app's own checks (an active account with a role) run on the page this opens.
  return NextResponse.redirect(new URL(safeNext(params.get("next")), request.url));
}
