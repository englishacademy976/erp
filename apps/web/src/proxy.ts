import { updateSession } from "@eam/server/session";
import type { NextRequest } from "next/server";

const PUBLIC_PATHS = ["/login", "/auth", "/setup"];

export async function proxy(request: NextRequest) {
  return updateSession(request, { publicPaths: PUBLIC_PATHS });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
