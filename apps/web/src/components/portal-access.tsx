import { Badge, buttonClasses, Panel } from "@eam/ui";
import { createClient } from "@eam/server/supabase";
import { revokePortal, invitePortal } from "@/app/(app)/students/portal-actions";
import { DialogButton } from "@/components/dialog";
import { PortalInviteForm } from "@/components/portal-invite-form";
import { hasRole, type CurrentUser } from "@/lib/auth";
import { must } from "@/lib/data/util";

/**
 * The student's portal access on their page: whether they and their parents can sign in, their XP, and (for the office)
 * buttons that create a one-time sign-in link.
 */
export async function PortalAccess({ studentId, studentEmail, user }: { studentId: string; studentEmail: string | null; user: CurrentUser }) {
  const supabase = await createClient();
  const [studentRow, guardians, xp] = await Promise.all([
    supabase.from("students").select("profile_id, profiles(email, is_active)").eq("id", studentId).maybeSingle(),
    supabase.from("guardians").select("id, relation, profiles(id, full_name, email, is_active)").eq("student_id", studentId),
    supabase.from("student_xp").select("xp, level").eq("student_id", studentId).maybeSingle(),
  ]);
  const account = must(studentRow);
  const profile = Array.isArray(account?.profiles) ? account.profiles[0] : account?.profiles;
  const parents = must(guardians);
  const office = hasRole(user.role, ["admin", "manager"]);
  const admin = hasRole(user.role, ["admin"]);

  return (
    <Panel title="Сурагчийн портал" description={xp.data ? `${xp.data.xp} XP, ${xp.data.level}-р түвшин` : "XP хараахан алга"}>
      <ul className="flex flex-col gap-3 text-[14px]">
        <li className="flex flex-wrap items-center justify-between gap-2">
          <span>
            <span className="block font-medium text-ink">Сурагч</span>
            <span className="text-[13px] text-ink-muted">{profile ? profile.email : "Порталд уригдаагүй"}</span>
          </span>
          <span className="flex items-center gap-2">
            {profile ? profile.is_active ? <Badge tone="green">Нэвтэрч болно</Badge> : <Badge tone="red">Хаалттай</Badge> : null}
            {office ? (
              <DialogButton
                label={profile ? "Шинэ холбоос" : "Урих"}
                title={profile ? "Шинэ нэвтрэх холбоос" : "Сурагчийг порталд урих"}
                description="Нэг удаагийн холбоос үүсгэнэ. Имэйл явуулахгүй; та өөрөө өгнө."
                variant="link"
                size="sm"
              >
                <PortalInviteForm action={invitePortal.bind(null, studentId, "student")} kind="student" defaultEmail={profile?.email ?? studentEmail} />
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
        </li>
        {parents.map((g) => {
          const parent = Array.isArray(g.profiles) ? g.profiles[0] : g.profiles;
          return (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <span className="block font-medium text-ink">
                  {parent?.full_name}
                  {g.relation ? <span className="font-normal text-ink-muted"> ({g.relation})</span> : null}
                </span>
                <span className="text-[13px] text-ink-muted">{parent?.email}</span>
              </span>
              {parent?.is_active ? <Badge tone="green">Нэвтэрч болно</Badge> : <Badge tone="red">Хаалттай</Badge>}
            </li>
          );
        })}
      </ul>
      {office ? (
        <div className="mt-4 border-t border-line pt-3">
          <DialogButton
            label="Эцэг эхийг урих"
            title="Эцэг эхийг порталд урих"
            description="Эцэг эх зөвхөн өөрийн хүүхдийн мэдээллийг харна."
            variant="link"
            size="sm"
          >
            <PortalInviteForm action={invitePortal.bind(null, studentId, "parent")} kind="parent" />
          </DialogButton>
        </div>
      ) : null}
    </Panel>
  );
}
