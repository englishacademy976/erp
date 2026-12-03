import "server-only";
import { isPortalRole, type AppRole } from "@eam/core";
import { requireUser as requireSignedIn, type RequireOptions } from "@eam/server/auth";
import { redirect } from "next/navigation";

export { getCurrentUser, type CurrentUser } from "@eam/server/auth";

/** Roles this app serves (the proxy reads it too). */
export const PORTAL_ROLES: readonly AppRole[] = ["student", "parent"];

/** A signed-in, active student or parent; staff are sent to the ERP. */
export async function requirePortalUser(options?: RequireOptions) {
  const user = await requireSignedIn(options);
  if (!isPortalRole(user.role)) redirect("/auth/wrong-app");
  return user;
}
