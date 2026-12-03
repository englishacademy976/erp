import { formatNumber, fullName } from "@eam/db";
import { EmptyState, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AwardXp } from "@/components/award-xp";
import { BodySkeleton } from "@/components/page-header";
import { Meter, StudentCell } from "@/components/teaching";
import { withRole } from "@/lib/auth";
import { getClass, getClassProgress, getClassXpEvents } from "@/lib/data/teaching";
import { whenLabel } from "@/lib/when";

export const metadata: Metadata = { title: "Ангийн XP оноо" };

export default function ClassXpPage({ params }: PageProps<"/teacher/classes/[id]/xp">) {
  return (
    <Suspense fallback={<BodySkeleton height={560} />}>
      <ClassXp params={params} />
    </Suspense>
  );
}

async function ClassXp({ params }: { params: PageProps<"/teacher/classes/[id]/xp">["params"] }) {
  const { id } = await params;
  const [user, [g, students]] = await withRole(["teacher"], Promise.all([getClass(id), getClassProgress(id)]));
  const ranked = students.toSorted((a, b) => b.xp - a.xp);
  const top = Math.max(ranked[0]?.xp ?? 0, 1);
  // Covering one lesson is not enough to give XP: award_xp() accepts only the class's own teacher.
  const canAward = g?.teacher_id === user.teacherId;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Panel title="XP оноо" description="Ирц, даалгавар, цээжилсэн үг, таны өгсөн оноо" bodyClassName="p-0">
        {ranked.length ? (
          <Table>
            <THead>
              <TR>
                <TH className="w-12">№</TH>
                <TH>Сурагч</TH>
                <TH>Нийт XP</TH>
                <TH className="text-right">7 хоногт</TH>
                {canAward ? <TH /> : null}
              </TR>
            </THead>
            <TBody>
              {ranked.map((s, i) => (
                <TR key={s.student_id} className="hover:bg-paper">
                  <TD className="tabular text-ink-muted">{i + 1}</TD>
                  <TD className="min-w-52 py-2.5">
                    <StudentCell id={s.student_id} person={s} detail={`${s.xp_level}-р түвшин`} />
                  </TD>
                  <TD className="w-1/3">
                    <Meter value={s.xp} max={top} label={formatNumber(s.xp)} />
                  </TD>
                  <TD className="tabular text-right">{s.xp_week ? `+${formatNumber(s.xp_week)}` : "0"}</TD>
                  {canAward ? (
                    <TD className="text-right">
                      <AwardXp studentId={s.student_id} person={s} />
                    </TD>
                  ) : null}
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="Сурагч элсээгүй байна" />
        )}
      </Panel>
      <Suspense fallback={<BodySkeleton height={420} />}>
        <LatestXp students={students.map((s) => ({ id: s.student_id, name: fullName(s) }))} />
      </Suspense>
    </div>
  );
}

async function LatestXp({ students }: { students: { id: string; name: string }[] }) {
  const events = await getClassXpEvents(students.map((s) => s.id));
  const now = new Date().getTime();
  const names = new Map(students.map((s) => [s.id, s.name]));
  return (
    <Panel title="Сүүлийн оноо" className="xl:self-start">
      {events.length ? (
        <ul className="flex flex-col gap-4">
          {events.map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3">
              <span className="min-w-0 leading-snug">
                <span className="block truncate text-[14px] font-medium">{names.get(e.student_id)}</span>
                <span className="block text-[13px] text-ink-muted">{e.note ?? e.xp_sources?.label}</span>
                <span className="tabular block text-[12px] text-ink-muted">{whenLabel(e.created_at, now)}</span>
              </span>
              <span className="tabular shrink-0 text-[14px] font-semibold text-accent-strong">
                {e.points > 0 ? "+" : ""}
                {e.points}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-ink-muted">Оноо хараахан аваагүй байна.</p>
      )}
    </Panel>
  );
}
