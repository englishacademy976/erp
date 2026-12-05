import { updateSession } from "@eam/server/session";
import type { NextRequest } from "next/server";

// Signed-out visitors may only open these. A phone fetches the manifest without the session. The /api routes take browser error
// and CSP reports (origin-checked and rate-limited by IP), so errors on the sign-in page are reported too.
const PUBLIC_PATHS = ["/login", "/privacy", "/auth", "/api/client-errors", "/api/csp-report", "/manifest.webmanifest"];

export async function proxy(request: NextRequest) {
  return updateSession(request, { publicPaths: PUBLIC_PATHS, roles: ["student"], wrongAppPath: "/auth/pending" });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
