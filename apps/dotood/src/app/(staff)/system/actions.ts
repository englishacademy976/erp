"use server";

import { EMPLOYEE_ROLES, isPortalRole } from "@eam/core";
import { createAdminClient } from "@eam/server/admin";
import { logAuditEvent } from "@eam/server/audit";
import { reportError } from "@eam/server/errors";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { failed, type ActionState } from "@/lib/forms";

const ENGINEER = ["engineer"] as const;
const BANNED = "876000h";

/**
 * The engineer changes an account's role or switches it off. Staff roles come from the employee list; portal accounts
 * keep their role. The engineer role itself is never touched from the app (scripts/db.mjs grant-engineer).
 */
export async function updateAccount(profileId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  const me = await requireRole(ENGINEER);
  if (!z.uuid().safeParse(profileId).success) return { error: "Хэрэглэгч олдсонгүй." };
  if (profileId === me.id) return { error: "Өөрийнхөө эрх, төлөвийг өөрчлөх боломжгүй." };

  const supabase = await createClient();
  const { data: target } = await supabase.from("profiles").select("role, is_active").eq("id", profileId).maybeSingle();
  if (!target) return { error: "Хэрэглэгч олдсонгүй." };
  if (target.role === "engineer") return { error: "Инженерийн эрхийг зөвхөн скриптээр удирдана." };

  const isActive = fd.get("is_active") === "on";
  let role = target.role;
  if (!isPortalRole(target.role)) {
    const parsed = z.enum(EMPLOYEE_ROLES).safeParse(fd.get("role"));
    if (!parsed.success) return { error: "Эрх буруу байна." };
    role = parsed.data;
  }

  const { error } = await supabase.from("profiles").update({ role, is_active: isActive }).eq("id", profileId);
  if (error) return failed(error);

  const mirrored = await createAdminClient().auth.admin.updateUserById(profileId, {
    app_metadata: { role },
    ban_duration: isActive ? "none" : BANNED,
  });
  if (mirrored.error) {
    await reportError({
      app: "web",
      kind: "action",
      route: "/system/users",
      message: `updateUserById failed: ${mirrored.error.message}`,
      userId: me.id,
      userRole: me.role,
    });
    return { error: "Эрх хадгалагдсан ч нэвтрэлтийн тохиргоог шинэчилж чадсангүй. Дахин хадгална уу." };
  }
  if (target.is_active !== isActive) await logAuditEvent("web", me.id, isActive ? "account_enabled" : "account_disabled", "profiles", profileId);
  refresh();
  return { ok: true, message: "Хадгаллаа." };
}

/** Signs an account out everywhere (it keeps its role; it just has to sign in again). */
export async function revokeSessions(profileId: string): Promise<ActionState> {
  await requireRole(ENGINEER);
  if (!z.uuid().safeParse(profileId).success) return { error: "Хэрэглэгч олдсонгүй." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("system_revoke_sessions", { p_user: profileId });
  if (error) return failed(error);
  refresh();
  return { ok: true, message: data ? `${data} нэвтрэлтийг цуцаллаа.` : "Идэвхтэй нэвтрэлт байгаагүй." };
}
