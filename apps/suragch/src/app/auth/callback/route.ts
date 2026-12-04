import { isPortalRole, type AppRole } from "@eam/core";
import { finishGoogleSignIn } from "@eam/server/google";
import type { NextRequest } from "next/server";

/** Students only: anyone else is told their Gmail is not registered. */
export const GET = (request: NextRequest) => finishGoogleSignIn("portal", request, (role) => isPortalRole(role as AppRole));
