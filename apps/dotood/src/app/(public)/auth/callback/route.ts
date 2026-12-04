import { isPortalRole, type AppRole } from "@eam/core";
import { finishGoogleSignIn } from "@eam/server/google";
import type { NextRequest } from "next/server";

/** Staff only: a student is told their Gmail has no access, and learns nothing more. */
export const GET = (request: NextRequest) => finishGoogleSignIn("web", request, (role) => !isPortalRole(role as AppRole));
