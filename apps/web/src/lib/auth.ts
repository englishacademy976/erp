import "server-only";
import type { Enums } from "@eam/db";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type AppRole = Enums<"app_role">;

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  isActive: boolean;
  teacherId: string | null;
};

export const STAFF: AppRole[] = ["admin", "manager", "accountant"];
export const MANAGERS: AppRole[] = ["admin", "manager"];

/** The signed-in user and their profile, read once per request. Null when signed out. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;

  // One round trip: the profile with its linked teacher record (teachers.profile_id is unique, so it is one-to-one).
  const { data: profile, error } = await supabase.from("profiles").select("email, full_name, role, is_active, teachers(id)").eq("id", userId).maybeSingle();
  // A failed lookup is an outage, not a missing permission: show the error page (with retry) instead of "access pending".
  if (error) throw new Error(`Could not load your profile: ${error.message}`);
  const teacher = Array.isArray(profile?.teachers) ? profile.teachers[0] : profile?.teachers;

  return {
    id: userId,
    email: profile?.email ?? String(data.claims.email ?? ""),
    fullName: profile?.full_name || String(data.claims.email ?? ""),
    role: profile?.role ?? "teacher",
    isActive: profile?.is_active ?? false,
    teacherId: teacher?.id ?? null,
  };
});

/** For pages and actions: a signed-in, active user, or a redirect. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.isActive) redirect("/auth/pending");
  return user;
}

/** Like requireUser, but also checks the role. Pages send other roles back to the dashboard. */
export async function requireRole(roles: AppRole[]) {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/?denied=1");
  return user;
}

export const isStaff = (role: AppRole) => STAFF.includes(role);
export const isManager = (role: AppRole) => MANAGERS.includes(role);
