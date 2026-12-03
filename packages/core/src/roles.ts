import type { Enums } from "@eam/db";

/**
 * Roles and what they may do, shared by both apps. The database is the real authority (RLS, private.has_role and the
 * private.guard_profile trigger); these lists decide what the UI offers and what a server action checks before it
 * reaches the database. Keep them in step with supabase/migrations/20261203000100_harden_roles.sql.
 */
export type AppRole = Enums<"app_role">;

/**
 * Academy staff who work in the ERP with the business data. 'accountant' and 'parent' are retired (the database refuses
 * to give them to anyone); the office handles money and the portal is for students only.
 */
export const EMPLOYEE_ROLES = ["director", "admin", "manager", "teacher"] as const satisfies readonly AppRole[];
/** Students: the portal app only. */
export const PORTAL_ROLES = ["student"] as const satisfies readonly AppRole[];

/** Office roles: every branch's students, classes and money. A director counts as an admin everywhere. */
export const STAFF: readonly AppRole[] = ["admin", "manager"];
/** Office roles that run admissions, classes and the timetable. */
export const MANAGERS: readonly AppRole[] = ["admin", "manager"];

/** Whether `role` is one of `allowed`. Mirrors private.has_role: a director passes wherever an admin does. */
export function hasRole(role: AppRole | null | undefined, allowed: readonly AppRole[]): boolean {
  if (!role) return false;
  return allowed.includes(role) || (role === "director" && allowed.includes("admin"));
}

export const isStaff = (role: AppRole | null | undefined) => hasRole(role, STAFF);
export const isManager = (role: AppRole | null | undefined) => hasRole(role, MANAGERS);
export const isEmployee = (role: AppRole | null | undefined) => role != null && (EMPLOYEE_ROLES as readonly AppRole[]).includes(role);
export const isPortalRole = (role: AppRole | null | undefined) => role != null && (PORTAL_ROLES as readonly AppRole[]).includes(role);

/**
 * Roles `actor` may give to someone else from the staff screens. Mirrors private.guard_profile: only a director (or the
 * engineer) manages directors, and the engineer role is never handed out from the app (a script and an allowlist do it).
 */
export function assignableRoles(actor: AppRole): AppRole[] {
  if (actor === "director" || actor === "engineer") return [...EMPLOYEE_ROLES];
  if (actor === "admin") return ["admin", "manager", "teacher"];
  return [];
}

/** Whether `actor` may change the role or access of an account that currently has role `target`. */
export function canManageAccount(actor: AppRole, target: AppRole): boolean {
  if (target === "engineer") return false;
  if (target === "director") return actor === "director" || actor === "engineer";
  return hasRole(actor, ["admin"]) || actor === "engineer";
}
