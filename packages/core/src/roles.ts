import type { Enums } from "@eam/db";

/**
 * Roles and what they may do, shared by both apps. The database is the real authority (RLS and the private.has_role
 * helper); these lists only decide what the UI shows and which checks a server action makes before it reaches the DB.
 * Keep them in step with supabase/migrations.
 */
export type AppRole = Enums<"app_role">;

/** Office roles: they see every branch's students, classes and money. */
export const STAFF: readonly AppRole[] = ["admin", "manager", "accountant"];
/** Office roles that run admissions, classes and the timetable. */
export const MANAGERS: readonly AppRole[] = ["admin", "manager"];

/** Whether `role` is one of `allowed`. Mirrors private.has_role in the database. */
export function hasRole(role: AppRole | null | undefined, allowed: readonly AppRole[]): boolean {
  return role != null && allowed.includes(role);
}

export const isStaff = (role: AppRole | null | undefined) => hasRole(role, STAFF);
export const isManager = (role: AppRole | null | undefined) => hasRole(role, MANAGERS);
