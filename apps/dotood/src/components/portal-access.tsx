import { Badge, buttonClasses, Panel } from "@eam/ui";
import { createClient } from "@eam/server/supabase";
import { invitePortal, revokePortal } from "@/app/(staff)/students/portal-actions";
import { DialogButton } from "@/components/dialog";
import { PortalInviteForm } from "@/components/portal-invite-form";
import { hasRole, type CurrentUser } from "@/lib/auth";
import { must } from "@/lib/data/util";

/**
 * The student's portal access on their page: whether they can sign in, their XP, and (for the office) a button that
 * creates a one-time sign-in link.
 */
export async function PortalAccess({ studentId, studentEmail, user }: { studentId: string; studentEmail: string | null; user: CurrentUser }) {
  const supabase = await createClient();
  const [studentRow, xp] = await Promise.all([
    supabase.from("students").select("profile_id, profiles(email, is_active)").eq("id", studentId).maybeSingle(),
    supabase.from("student_xp").select("xp, level").eq("student_id", studentId).maybeSingle(),
  ]);
  const account = must(studentRow);
  const profile = Array.isArray(account?.profiles) ? account.profiles[0] : account?.profiles;
  const office = hasRole(user.role, ["admin", "manager"]);
  const admin = hasRole(user.role, ["admin"]);

  return (
    <Panel title="Сурагчийн портал" description={xp.data ? `${xp.data.xp} XP, ${xp.data.level}-р түвшин` : "XP хараахан алга"}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
        <span>
          <span className="block font-medium text-ink">Нэвтрэх эрх</span>
          <span className="text-[13px] text-ink-muted">{profile ? profile.email : "Порталд уригдаагүй"}</span>
        </span>
        <span className="flex items-center gap-2">
          {profile ? profile.is_active ? <Badge tone="green">Нэвтэрч болно</Badge> : <Badge tone="red">Хаалттай</Badge> : null}
          {office ? (
            <DialogButton
              label={profile ? "Имэйл, холбоос" : "Урих"}
              title={profile ? "Нэвтрэх имэйл ба холбоос" : "Сурагчийг порталд урих"}
              description="Gmail хаягтай сурагч Google товчоор шууд нэвтэрнэ. Бусад нь доорх нэг удаагийн холбоосоор орно."
              variant="link"
              size="sm"
            >
              <PortalInviteForm action={invitePortal.bind(null, studentId)} defaultEmail={profile?.email ?? studentEmail} currentEmail={profile?.email} />
            </DialogButton>
          ) : null}
          {admin && account?.profile_id && profile?.is_active ? (
            <form action={revokePortal.bind(null, studentId, account.profile_id)}>
              <button type="submit" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                Хаах
              </button>
            </form>
          ) : null}
        </span>
      </div>
    </Panel>
  );
}
