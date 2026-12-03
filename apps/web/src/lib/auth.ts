import "server-only";
import { hasRole, isEmployee, type AppRole } from "@eam/core";
import { requireUser as requireSignedIn, type CurrentUser, type RequireOptions } from "@eam/server/auth";
import { redirect } from "next/navigation";
import { WEB_ROLES } from "./web-roles";

// The staff app's data access layer for the session. The shared implementation lives in @eam/server/auth; this file adds
// which accounts belong in this app: academy employees, plus the engineer on /system and /account only.
export { getCurrentUser, type CurrentUser } from "@eam/server/auth";
export { assignableRoles, canManageAccount, hasRole, isEmployee, isManager, isStaff, MANAGERS, STAFF, type AppRole } from "@eam/core";
export { WEB_ROLES } from "./web-roles";

function sendAway(user: CurrentUser): never {
  if (user.role === "engineer") redirect("/system");
  redirect("/auth/wrong-app");
}

/** A signed-in, active academy employee (director, admin, manager, accountant, teacher), or a redirect. */
export async function requireUser(options?: RequireOptions) {
  const user = await requireSignedIn(options);
  if (!isEmployee(user.role)) sendAway(user);
  return user;
}

/** Like requireUser, but also checks the role. A director passes wherever an admin does. */
export async function requireRole(roles: readonly AppRole[], options?: RequireOptions) {
  const user = await requireSignedIn(options);
  if (hasRole(user.role, roles)) return user;
  if (!isEmployee(user.role)) sendAway(user);
  redirect("/?denied=1");
}

/** Pages every account of this app may open, the engineer included (their own account page). */
export async function requireAccount(options?: RequireOptions) {
  const user = await requireSignedIn(options);
  if (!hasRole(user.role, WEB_ROLES)) sendAway(user);
  return user;
}
