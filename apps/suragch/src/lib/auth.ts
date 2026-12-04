import "server-only";
import { isPortalRole, type AppRole } from "@eam/core";
import { requireUser as requireSignedIn, type RequireOptions } from "@eam/server/auth";
import { redirect } from "next/navigation";

export { getCurrentUser, type CurrentUser } from "@eam/server/auth";

/** The portal is for students only (the proxy reads this too). */
export const PORTAL_ROLES: readonly AppRole[] = ["student"];

/** A signed-in, active student. Anyone else only learns that they have no access here. */
export async function requirePortalUser(options?: RequireOptions) {
  const user = await requireSignedIn(options);
  if (!isPortalRole(user.role)) redirect("/auth/pending");
  return user;
}
