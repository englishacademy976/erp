import type { Enums } from "@eam/db";

/**
 * Roles and what they may do, shared by both apps. The database is the real authority (RLS, private.has_role and the
 * private.guard_profile trigger); these lists decide what the UI offers and what a server action checks before it
 * reaches the database. Keep them in step with supabase/migrations (harden_roles, info_role).
 *
 *   engineer   technical console            /system      (staff app)
 *   director   the whole academy, to read   /director    (sees what the training office sees, changes nothing)
 *   admin      training office, accounts    /office
 *   manager    training office              /office
 *   info       reception and admissions     /info        (no money, no pay)
 *   teacher    own classes and students     /teacher
 *   student    own timetable, results, XP   portal app
 *
 * 'accountant' and 'parent' are retired: the database refuses to give them to anyone.
 */
export type AppRole = Enums<"app_role">;

/** Academy staff who work in the ERP with the business data. */
export const EMPLOYEE_ROLES = ["director", "admin", "manager", "info", "teacher"] as const satisfies readonly AppRole[];
/** Students: the portal app only. */
export const PORTAL_ROLES = ["student"] as const satisfies readonly AppRole[];

/** The training office: every branch's students, classes and money. */
export const STAFF: readonly AppRole[] = ["admin", "manager"];
/** The training office again, for classes, the timetable, teachers and enrolments. */
export const MANAGERS: readonly AppRole[] = ["admin", "manager"];
/** Admissions: leads and registering students (the office and the information officer). */
export const ADMISSIONS: readonly AppRole[] = ["admin", "manager", "info"];
/** Who takes a lesson's register and records results (RLS narrows a teacher to their own lessons and students). */
export const TEACHING: readonly AppRole[] = ["admin", "manager", "teacher"];

/** Whether `role` is one of `allowed`: who may do something. */
export function hasRole(role: AppRole | null | undefined, allowed: readonly AppRole[]): boolean {
  return role != null && allowed.includes(role);
}

/**
 * Whether `role` may look at what `allowed` work with. The director sees whatever an admin does and changes none of it, so
 * pages ask this and everything that writes asks hasRole. (private.has_role gives the director an admin's rows for the same reason.)
 */
export function maySee(role: AppRole | null | undefined, allowed: readonly AppRole[]): boolean {
  return hasRole(role, allowed) || (role === "director" && allowed.includes("admin"));
}

export const isStaff = (role: AppRole | null | undefined) => hasRole(role, STAFF);
export const isManager = (role: AppRole | null | undefined) => hasRole(role, MANAGERS);
export const canAdmit = (role: AppRole | null | undefined) => hasRole(role, ADMISSIONS);
export const isEmployee = (role: AppRole | null | undefined) => role != null && (EMPLOYEE_ROLES as readonly AppRole[]).includes(role);
export const isPortalRole = (role: AppRole | null | undefined) => role != null && (PORTAL_ROLES as readonly AppRole[]).includes(role);

/** Where each role lands after signing in to the staff app (students belong to the portal). */
export function homeFor(role: AppRole | null | undefined): string {
  switch (role) {
    case "engineer":
      return "/system";
    case "director":
      return "/director";
    case "admin":
    case "manager":
      return "/office";
    case "info":
      return "/info";
    case "teacher":
      return "/teacher";
    default:
      return "/auth/wrong-app";
  }
}

/**
 * Roles `actor` may give to someone else from the staff screens. Mirrors private.guard_profile: only the engineer opens
 * teachers' logins and manages directors, and the engineer role is never handed out from the app (a script and an allowlist do it).
 */
export function assignableRoles(actor: AppRole): AppRole[] {
  if (actor === "engineer") return [...EMPLOYEE_ROLES];
  if (actor === "admin") return ["admin", "manager", "info"];
  return [];
}

/** Whether `actor` may change the role or access of an account that currently has role `target`. */
export function canManageAccount(actor: AppRole, target: AppRole): boolean {
  if (target === "engineer") return false;
  if (target === "teacher" || target === "director") return actor === "engineer";
  return hasRole(actor, ["admin", "engineer"]);
}
