import { homeFor, type AppRole } from "@eam/core";
import { updateSession } from "@eam/server/session";
import type { NextRequest } from "next/server";
import { WEB_ROLES } from "@/lib/web-roles";

// Signed-out visitors may only open these. The two /api routes accept browser error and CSP reports (they check the
// origin and rate-limit by IP themselves), so errors on the sign-in page are reported too.
const PUBLIC_PATHS = ["/login", "/auth", "/setup", "/api/client-errors", "/api/csp-report"];

export async function proxy(request: NextRequest) {
  // Each role has its own home (homeFor): "/" and /login go straight there.
  return updateSession(request, { publicPaths: PUBLIC_PATHS, roles: WEB_ROLES, wrongAppPath: "/auth/wrong-app", home: (role) => homeFor(role as AppRole) });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
