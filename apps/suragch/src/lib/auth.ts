import "server-only";
import { isPortalRole, type AppRole } from "@eam/core";
import { requireUser as requireSignedIn } from "@eam/server/auth";
import { redirect } from "next/navigation";

export { getCurrentUser, type CurrentUser } from "@eam/server/auth";

/** The portal is for students only (the proxy reads this too). */
export const PORTAL_ROLES: readonly AppRole[] = ["student"];

/** A signed-in, active student. Anyone else only learns that they have no access here. */
export async function requirePortalUser() {
  const user = await requireSignedIn();
  if (!isPortalRole(user.role)) redirect("/auth/pending");
  return user;
}
