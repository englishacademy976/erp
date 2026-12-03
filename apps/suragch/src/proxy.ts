import { updateSession } from "@eam/server/session";
import type { NextRequest } from "next/server";

// Signed-out visitors may only open these. The /api routes take browser error and CSP reports (origin-checked and
// rate-limited by IP), so errors on the sign-in page are reported too.
const PUBLIC_PATHS = ["/login", "/sign-up", "/forgot-password", "/auth", "/api/client-errors", "/api/csp-report"];

export async function proxy(request: NextRequest) {
  return updateSession(request, { publicPaths: PUBLIC_PATHS, roles: ["student"], wrongAppPath: "/auth/wrong-app" });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
