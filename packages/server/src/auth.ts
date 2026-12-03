import "server-only";
import { hasRole, type AppRole } from "@eam/core";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "./supabase";

export type CurrentUser = {
  id: string;
  email: string;
  fullName: string;
  role: AppRole;
  isActive: boolean;
  teacherId: string | null;
};

/** The signed-in user and their profile, read once per request. Null when signed out. The role comes from the database. */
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

/** Like requireUser, but also checks the role. Pages send other roles back to the home page. */
export async function requireRole(roles: readonly AppRole[]) {
  const user = await requireUser();
  if (!hasRole(user.role, roles)) redirect("/?denied=1");
  return user;
}
