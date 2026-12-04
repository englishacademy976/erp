import { formatDate, formatPercent } from "@eam/db";
import { cn, EmptyState, linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FillMeter } from "@/components/fill-meter";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { VERDICTS } from "@/lib/class-health";
import { getClassWatch } from "@/lib/data/director";
import { AttendanceLine, TeacherName, VerdictBadge } from "../parts";

export const metadata: Metadata = { title: "Ангиуд" };

/** Every running class side by side, the ones that slipped first. */
export default function DirectorClassesPage() {
  return (
    <>
      <PageHeader title="Ангиуд" description="Хичээллэж буй анги бүрийн байдал. Анхаарал хэрэгтэй нь эхэндээ." />
      <Suspense fallback={<BodySkeleton height={640} />}>
        <Classes />
      </Suspense>
    </>
  );
}

async function Classes() {
  const [, classes] = await withRole(["director"], getClassWatch());
  return (
    <Panel
      title={`${classes.length} анги хичээллэж байна`}
      description="Сүүлийн 4 долоо хоног. Доор нь өмнөх 4 долоо хоногийн үзүүлэлт."
      actions={
        <Link href="/groups?status=all" className={linkClasses}>
          Дууссан ангиуд
        </Link>
      }
      bodyClassName="p-0"
    >
      {classes.length ? (
        <>
          <p className="flex flex-wrap gap-2 px-6 pb-5">
            {VERDICTS.map((verdict) => {
              const n = classes.filter((c) => c.verdict === verdict).length;
              return n ? (
                <span key={verdict} className="inline-flex items-center gap-1.5 text-[14px] font-semibold">
                  <VerdictBadge verdict={verdict} /> {n}
                </span>
              ) : null;
            })}
          </p>
          <Table>
            <THead>
              <TR>
                <TH>Анги</TH>
                <TH>Байдал</TH>
                <TH>Багш</TH>
                <TH>Суралцагч</TH>
                <TH className="text-right">Ирц</TH>
                <TH>Ирц, 8 долоо хоног</TH>
                <TH className="text-right">Даалгавар хийсэн</TH>
                <TH className="text-right">Даалгаврын дүн</TH>
              </TR>
            </THead>
            <TBody>
              {classes.map((c) => {
                const slipping = c.verdict === "down" || c.verdict === "watch";
                return (
                  <TR key={c.group_id} className="hover:bg-paper">
                    <TD className="py-3">
                      <Link href={`/groups/${c.group_id}`} className="font-medium hover:underline">
                        {c.code}
                      </Link>
                      <span className="block text-xs whitespace-nowrap text-ink-muted">
                        {c.stage ?? c.course}, {formatDate(c.end_date)} хүртэл
                      </span>
                    </TD>
                    <TD className="py-3" title={c.reasons.join(". ")}>
                      <VerdictBadge verdict={c.verdict} />
                    </TD>
                    <TD className="py-3 whitespace-nowrap">
                      <TeacherName name={c.teacher} color={c.color} />
                    </TD>
                    <TD className="w-40 py-3">
                      <FillMeter value={c.students} max={c.capacity} />
                    </TD>
                    <Rate now={c.attendance_now} before={c.attendance_before} slipping={slipping} />
                    <TD className="py-3">
                      <AttendanceLine item={c} />
                    </TD>
                    <Rate now={c.homework_now} before={c.homework_before} slipping={slipping} />
                    <Rate now={c.marks_now} before={c.marks_before} slipping={slipping} />
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </>
      ) : (
        <EmptyState title="Одоо хичээллэж буй анги алга" />
      )}
    </Panel>
  );
}

/** The figure now, over the one before. It is red where a class that is slipping lost ground. */
function Rate({ now, before, slipping }: { now: number | null; before: number | null; slipping: boolean }) {
  const drop = slipping && now !== null && before !== null && before - now >= 5;
  return (
    <TD className="tabular py-3 text-right">
      <span className={cn("font-medium", drop && "text-negative")}>{now === null ? "—" : formatPercent(now, 0)}</span>
      <span className="block text-xs text-ink-muted">{before === null ? " " : formatPercent(before, 0)}</span>
    </TD>
  );
}
