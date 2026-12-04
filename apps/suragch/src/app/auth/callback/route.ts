import { isPortalRole } from "@eam/core";
import { reportError } from "@eam/server/errors";
import { clientIp, underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { after, NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/safe-next";

/** Sign-ups are off, so Supabase refuses a Google account the office has not registered, and one it has closed. */
const REFUSED = new Set(["signup_disabled", "user_banned", "email_exists", "provider_email_needs_verification"]);

/** Where Google sends a student back. Their account must already exist: nothing here creates one. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const toLogin = (error?: "unregistered" | "google") => NextResponse.redirect(new URL(error ? `/login?error=${error}` : "/login", request.url));

  const code = params.get("code");
  if (!code) {
    const reason = params.get("error_code");
    if (reason && REFUSED.has(reason)) return toLogin("unregistered");
    // Pressing "Cancel" at Google.
    if (params.get("error") === "access_denied") return toLogin();
    after(() => reportError({ app: "portal", kind: "action", route: "/auth/callback", message: `Google sign-in failed: ${reason ?? "no code"}` }));
    return toLogin("google");
  }

  // A whole class may sign in from one address, so the limit is high; Google has already checked the person.
  if (!(await underLimit("sign_in", `portal|google|${await clientIp()}`, 200, 900))) return toLogin("google");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    after(() =>
      reportError({ app: "portal", kind: "action", route: "/auth/callback", message: `exchangeCodeForSession failed: ${error.code ?? ""} ${error.message}` }),
    );
    return toLogin("google");
  }
  // A staff account gets the same answer as an unregistered one: this site says nothing about the ERP.
  if (!isPortalRole(data.user.app_metadata.role)) {
    await supabase.auth.signOut({ scope: "local" });
    return toLogin("unregistered");
  }
  // The portal's own checks (an active student account) run on the page this opens.
  return NextResponse.redirect(new URL(safeNext(params.get("next")), request.url));
}
