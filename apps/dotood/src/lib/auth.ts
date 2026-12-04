import "server-only";
import { hasRole, homeFor, isEmployee, maySee, type AppRole } from "@eam/core";
import { requireUser as requireSignedIn, type CurrentUser } from "@eam/server/auth";
import { redirect } from "next/navigation";
import { WEB_ROLES } from "./web-roles";

// The staff app's data access layer for the session. The shared implementation lives in @eam/server/auth; this file adds
// which accounts belong in this app and where each role belongs inside it (homeFor in @eam/core).
export { getCurrentUser, type CurrentUser } from "@eam/server/auth";
export {
  ADMISSIONS,
  assignableRoles,
  canAdmit,
  canManageAccount,
  hasRole,
  homeFor,
  isEmployee,
  isManager,
  isStaff,
  MANAGERS,
  maySee,
  STAFF,
  TEACHING,
  type AppRole,
} from "@eam/core";
export { WEB_ROLES } from "./web-roles";

function sendAway(user: CurrentUser): never {
  redirect(homeFor(user.role));
}

/** A signed-in, active academy employee (director, admin, manager, information officer, teacher), or a redirect. */
export async function requireUser() {
  const user = await requireSignedIn();
  if (!isEmployee(user.role)) sendAway(user);
  return user;
}

/**
 * Like requireUser, but also checks the role. Anyone else is sent back to their own home with a notice, so each role only
 * ever works in its own area.
 */
export async function requireRole(roles: readonly AppRole[]) {
  const user = await requireSignedIn();
  if (hasRole(user.role, roles)) return user;
  deny(user);
}

/** For pages that change nothing themselves: as requireRole, and the director may look wherever an admin works (maySee). */
export async function requireReader(roles: readonly AppRole[]) {
  const user = await requireSignedIn();
  if (maySee(user.role, roles)) return user;
  deny(user);
}

/**
 * The role check and a data load run together (no waterfall), but the role check decides first: someone without the role
 * is sent home even when the load fails because the database refused them too (the engineer's RPCs raise an error).
 * Start the load before calling: `await withRole(["engineer"], getSystemOverview())`.
 */
export async function withRole<T>(roles: readonly AppRole[], load: Promise<T>): Promise<[CurrentUser, T]> {
  load.catch(() => {}); // seen here so a refusal is not an unhandled rejection; awaited below once the role is confirmed
  const user = await requireRole(roles);
  return [user, await load];
}

/** Sends an employee back to their own home with the "not your area" notice (anyone else to their own app). */
export function deny(user: CurrentUser): never {
  if (!isEmployee(user.role)) sendAway(user);
  redirect(`${homeFor(user.role)}?denied=1`);
}

/** Pages every account of this app may open, the engineer included (their own account page). */
export async function requireAccount() {
  const user = await requireSignedIn();
  if (!hasRole(user.role, WEB_ROLES)) sendAway(user);
  return user;
}
