"use server";

import { createAdminClient } from "@eam/server/admin";
import { logAuditEvent } from "@eam/server/audit";
import { reportError } from "@eam/server/errors";
import { underLimit } from "@eam/server/rate-limit";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import QRCode from "qrcode";
import { z } from "zod";
import { MANAGERS, requireRole } from "@/lib/auth";

export type InviteState = { error?: string; link?: string; qr?: string; email?: string };

const PORTAL_URL = (process.env.NEXT_PUBLIC_PORTAL_URL ?? "http://localhost:3200").replace(/\/$/, "");

const schema = z.object({ email: z.email("Имэйл хаяг буруу байна.").max(200) });

/**
 * Gives a student a portal account and a one-time sign-in link, shown once to the staff
 * member as a link and a QR code to hand over in person or by message. Nothing is emailed (the project has no SMTP).
 * The account is created inactive with the Auth API, then linked and activated with the staff member's own session
 * (link_portal_account), so the database checks who may do it and audits it. The link itself is never stored or logged.
 * A student whose email is a Google account can also sign in with Google, which needs no link. That makes a mistyped
 * address dangerous, so a different email replaces the student's account rather than adding a second way in.
 */
export async function invitePortal(studentId: string, _prev: InviteState, fd: FormData): Promise<InviteState> {
  const me = await requireRole(MANAGERS);
  if (!z.uuid().safeParse(studentId).success) return { error: "Буруу хүсэлт." };
  const parsed = schema.safeParse({
    email: String(fd.get("email") ?? "")
      .trim()
      .toLowerCase(),
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  if (!(await underLimit("invite", me.id, 30, 3600))) return { error: "Нэг цагт хэт олон урилга үүсгэлээ. Түр хүлээнэ үү." };
  const { email } = parsed.data;

  const supabase = await createClient();
  const admin = createAdminClient();
  const { data: student } = await supabase.from("students").select("id, first_name, last_name, profile_id, profiles(role)").eq("id", studentId).maybeSingle();
  if (!student) return { error: "Суралцагч олдсонгүй." };

  // Find or create the account.
  let userId: string | null = null;
  const created = await admin.auth.admin.createUser({
    email,
    email_confirm: true,
    user_metadata: { full_name: `${student.last_name} ${student.first_name}` },
  });
  if (created.data.user) {
    userId = created.data.user.id;
    if (student.profile_id) {
      // Deleting the old account ends its sessions and forgets its Google sign-in; the student's own record is untouched.
      const old = Array.isArray(student.profiles) ? student.profiles[0] : student.profiles;
      const removed = old?.role === "student" ? await admin.auth.admin.deleteUser(student.profile_id) : null;
      if (!removed || removed.error) {
        await admin.auth.admin.deleteUser(userId);
        await reportError({
          app: "web",
          kind: "action",
          route: "/students/[id]",
          message: `portal account not replaced: ${removed?.error?.message ?? "the linked account is not a student's"}`,
          userId: me.id,
          userRole: me.role,
        });
        return { error: "Имэйлийг сольж чадсангүй. Дахин оролдоно уу." };
      }
      await logAuditEvent("web", me.id, "portal_email_changed", "students", studentId);
    }
  } else if (created.error?.code === "email_exists") {
    const { data: existing } = await supabase.from("profiles").select("id, role, is_active").eq("email", email).maybeSingle();
    // An existing email is only accepted when it is this student's own account (issuing a new link).
    if (!existing || existing.id !== student.profile_id) return { error: "Энэ имэйл өөр бүртгэлд ашиглагдаж байна." };
    userId = existing.id;
  } else {
    await reportError({
      app: "web",
      kind: "action",
      route: "/students/[id]",
      message: `portal createUser failed: ${created.error?.message}`,
      userId: me.id,
      userRole: me.role,
    });
    return { error: "Данс үүсгэж чадсангүй. Дахин оролдоно уу." };
  }

  const linked = await supabase.rpc("link_portal_account", { p_user: userId, p_student: studentId });
  if (linked.error) {
    if (created.data.user) await admin.auth.admin.deleteUser(userId);
    if (linked.error.code === "23505") return { error: "Энэ суралцагч порталын данстай байна." };
    await reportError({
      app: "web",
      kind: "database",
      message: `link_portal_account: ${linked.error.code} ${linked.error.message}`,
      userId: me.id,
      userRole: me.role,
    });
    return { error: "Холбож чадсангүй. Дахин оролдоно уу." };
  }
  // Mirror the role into the token for routing; lift any ban left from an earlier deactivation.
  await admin.auth.admin.updateUserById(userId, { app_metadata: { role: "student" }, ban_duration: "none" });

  const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const hashed = linkData?.properties?.hashed_token;
  if (linkError || !hashed) {
    await reportError({ app: "web", kind: "action", message: `generateLink failed: ${linkError?.message ?? "no token"}`, userId: me.id, userRole: me.role });
    return { error: "Холбоос үүсгэж чадсангүй. Дахин оролдоно уу." };
  }
  const link = `${PORTAL_URL}/auth/confirm?token_hash=${encodeURIComponent(hashed)}&type=magiclink`;
  const qr = await QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#111114", light: "#ffffff" } });

  await logAuditEvent("web", me.id, "portal_link_issued", "students", studentId);
  refresh();
  return { link, qr, email };
}

/** Stops a portal account from signing in anywhere (an admin can reactivate it by issuing a new invite). */
export async function revokePortal(studentId: string, profileId: string): Promise<void> {
  const me = await requireRole(["admin"]);
  if (!z.uuid().safeParse(profileId).success) return;
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ is_active: false }).eq("id", profileId);
  if (error) {
    await reportError({ app: "web", kind: "database", message: `revokePortal: ${error.code} ${error.message}`, userId: me.id, userRole: me.role });
    return;
  }
  await createAdminClient().auth.admin.updateUserById(profileId, { ban_duration: "876000h" });
  await logAuditEvent("web", me.id, "account_disabled", "students", studentId);
  refresh();
}
