import { formatDate, formatTime, leadStageLabels, programLabels, weekdayShort } from "@eam/db";
import { cn, linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { ActionCard, StatCard } from "@/components/stat-card";
import { getAdmissionsDesk } from "@/lib/data/admissions";
import type { SearchParams } from "@/lib/data/util";
import { CalendarCard, DeniedNotice, HomeGrid, TilesSkeleton, TodayCard } from "@/views/home";

/**
 * 4. The information officer's home: who to call today, admissions this month, classes with free seats to offer and
 * today's lessons. No money and no pay: RLS hides payments, expenses and teachers' rates from this role.
 */
export function InfoDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <Suspense fallback={null}>
        <DeniedNotice searchParams={searchParams} />
      </Suspense>
      <HomeGrid
        main={
          <>
            <Suspense fallback={<TilesSkeleton />}>
              <Tiles />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={420} />}>
              <Calls />
            </Suspense>
          </>
        }
        side={
          <Suspense fallback={<BodySkeleton height={880} />}>
            <CalendarCard searchParams={searchParams} home="/info" />
          </Suspense>
        }
      />
      <div className="mt-6 flex flex-col gap-6">
        <Suspense fallback={<BodySkeleton height={360} />}>
          <OpenGroups />
        </Suspense>
        <Suspense fallback={<BodySkeleton height={420} />}>
          <TodayCard />
        </Suspense>
      </div>
    </>
  );
}

async function Tiles() {
  const d = await getAdmissionsDesk();
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <StatCard
        title="Өнөөдөр холбогдох"
        value={d.callCount}
        note={d.callCount ? "Хоцорсон болон өнөөдрийн дуудлага" : "Бүх дуудлага хийгдсэн"}
        href="/leads"
        tone={d.callCount ? "negative" : undefined}
      />
      <StatCard title="Энэ сарын хүсэлт" value={d.newLeads} note={`Нийт ${d.openLeads} хүсэлт шийдвэрлэгдээгүй`} href="/leads" />
      <StatCard title="Энэ сард бүртгэсэн" value={d.newStudents} note="Шинээр бүртгэгдсэн суралцагч" href="/students" />
      <ActionCard title="Шинэ хүсэлт" text="Утсаар эсвэл биеэр ирсэн сонирхогчийг бүртгэе" href="/leads/new" label="Хүсэлт бүртгэх" />
    </div>
  );
}

async function Calls() {
  const { calls, today } = await getAdmissionsDesk();
  return (
    <Panel
      title="Холбогдох хүмүүс"
      description="Холбогдох өдөр нь өнөөдөр эсвэл өнгөрсөн хүсэлтүүд."
      actions={
        <Link href="/leads" className={linkClasses}>
          Элсэлт
        </Link>
      }
      bodyClassName="p-0"
    >
      {calls.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Нэр</TH>
              <TH>Сонирхол</TH>
              <TH>Үе шат</TH>
              <TH>Өдөр</TH>
            </TR>
          </THead>
          <TBody>
            {calls.map((l) => (
              <TR key={l.id} className="hover:bg-paper">
                <TD>
                  <span className="block font-medium text-ink">{l.full_name}</span>
                  <a href={`tel:${l.phone}`} className="tabular text-xs text-ink-muted hover:text-ink">
                    {l.phone}
                  </a>
                </TD>
                <TD className="text-ink-muted">{l.interest ? programLabels[l.interest] : "—"}</TD>
                <TD className="text-ink-muted">{leadStageLabels[l.stage]}</TD>
                <TD className={cn("tabular", l.next_follow_up && l.next_follow_up < today ? "font-medium text-negative" : "text-ink")}>
                  {formatDate(l.next_follow_up)}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <p className="px-5 py-8 text-center text-[14px] text-ink-muted">Өнөөдөр холбогдох хүн алга.</p>
      )}
    </Panel>
  );
}

async function OpenGroups() {
  const { openGroups } = await getAdmissionsDesk();
  return (
    <Panel
      title="Сул суудалтай ангиуд"
      description="Шинэ суралцагчид санал болгож болох, элсэлт авч буй болон хичээллэж буй ангиуд."
      actions={
        <Link href="/groups" className={linkClasses}>
          Бүх анги
        </Link>
      }
      bodyClassName="p-0"
    >
      <Table>
        <THead>
          <TR>
            <TH>Анги</TH>
            <TH>Хуваарь</TH>
            <TH>Багш</TH>
            <TH>Эхлэх</TH>
            <TH className="text-right">Сул суудал</TH>
          </TR>
        </THead>
        <TBody>
          {openGroups.slice(0, 12).map((g) => (
            <TR key={g.id} className="hover:bg-paper">
              <TD>
                <Link href={`/groups/${g.id}`} className="font-medium hover:text-accent">
                  {g.code}
                </Link>
                <span className="block text-xs text-ink-muted">{g.course_name}</span>
              </TD>
              <TD className="text-ink-muted">
                {(g.weekdays ?? []).map((d) => weekdayShort[d]).join(", ")}, {formatTime(g.start_time)}–{formatTime(g.end_time)}
              </TD>
              <TD className="text-ink-muted">{g.teacher_name ?? "—"}</TD>
              <TD className="tabular">{formatDate(g.start_date)}</TD>
              <TD className="tabular text-right font-medium text-positive">
                {g.free}/{g.capacity}
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Panel>
  );
}
