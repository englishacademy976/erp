import "server-only";
import { createAdminClient } from "@eam/server/admin";
import { logAuditEvent } from "@eam/server/audit";
import { reportError } from "@eam/server/errors";
import type { CurrentUser } from "./auth";

/** What the caller already knows about the student's account; null: they have none. The caller has checked whose student it is. */
export type PortalLogin = { profileId: string; email: string | null };

const TAKEN = "Энэ Gmail өөр бүртгэлд ашиглагдаж байна.";

const log = (me: CurrentUser, route: string, message: string) => reportError({ app: "web", kind: "action", route, message, userId: me.id, userRole: me.role });

/** Creates a student's account: inactive until the database links it to their record under the staff member's own session. */
export async function createPortalAccount(me: CurrentUser, route: string, email: string, fullName: string): Promise<{ userId: string } | { error: string }> {
  const { data, error } = await createAdminClient().auth.admin.createUser({ email, email_confirm: true, user_metadata: { full_name: fullName } });
  if (data.user) return { userId: data.user.id };
  if (error?.code === "email_exists") return { error: TAKEN };
  await log(me, route, `portal createUser failed: ${error?.message}`);
  return { error: "Данс үүсгэж чадсангүй. Дахин оролдоно уу." };
}

/**
 * The account a student signs in with under `email`. Their Google account opens whatever address is registered, which makes a
 * mistyped one dangerous: a different email replaces the student's account rather than adding a second way in. Deleting the old
 * account ends its sessions and forgets its Google sign-in; the student's own record is untouched.
 */
export async function portalAccountFor(
  me: CurrentUser,
  route: string,
  student: { id: string; fullName: string; login: PortalLogin | null },
  email: string,
): Promise<{ userId: string; created: boolean } | { error: string }> {
  const { login } = student;
  if (login && login.email?.toLowerCase() === email) return { userId: login.profileId, created: false };
  const account = await createPortalAccount(me, route, email, student.fullName);
  if ("error" in account) return account;
  if (login) {
    const admin = createAdminClient();
    const removed = await admin.auth.admin.deleteUser(login.profileId);
    if (removed.error) {
      await admin.auth.admin.deleteUser(account.userId);
      await log(me, route, `portal account not replaced: ${removed.error.message}`);
      return { error: "Имэйлийг сольж чадсангүй. Дахин оролдоно уу." };
    }
    await logAuditEvent("web", me.id, "portal_email_changed", "students", student.id);
  }
  return { userId: account.userId, created: true };
}

/** Mirrors the role into the token for routing, and lifts any ban left from an earlier deactivation. */
export const finishPortalAccount = (userId: string) =>
  createAdminClient().auth.admin.updateUserById(userId, { app_metadata: { role: "student" }, ban_duration: "none" });
