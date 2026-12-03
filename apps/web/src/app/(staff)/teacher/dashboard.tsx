import { formatDayMonth, formatMNTCompact, formatTime } from "@eam/db";
import { linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { ActionCard, StatCard } from "@/components/stat-card";
import { requireUser } from "@/lib/auth";
import { getTeacherMonth } from "@/lib/data/dashboard";
import type { SearchParams } from "@/lib/data/util";
import { CalendarCard, DeniedNotice, HomeGrid, hours, TilesSkeleton, TodayCard } from "@/views/home";

/** 5. The teacher's home: their hours and pay so far, upcoming lessons, the calendar and today's lessons. */
export function TeacherDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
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
            <Suspense fallback={<BodySkeleton height={480} />}>
              <Upcoming />
            </Suspense>
          </>
        }
        side={
          <Suspense fallback={<BodySkeleton height={880} />}>
            <CalendarCard searchParams={searchParams} home="/teacher" />
          </Suspense>
        }
      />
      <div className="mt-6">
        <Suspense fallback={<BodySkeleton height={420} />}>
          <TodayCard mine />
        </Suspense>
      </div>
    </>
  );
}

/** The signed-in teacher's month, or null for an account not yet linked to a teacher record. */
async function myMonth() {
  const user = await requireUser();
  return { teacherId: user.teacherId, month: user.teacherId ? await getTeacherMonth(user.teacherId) : null };
}

async function Tiles() {
  const { teacherId, month } = await myMonth();
  const next = month?.upcoming[0];
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <StatCard
        title="Энэ сард заасан"
        value={hours(month?.hours?.teaching_hours)}
        note={`${month?.hours?.sessions ?? 0} хичээл, нэмэлт ${hours(month?.hours?.extra_hours)}`}
        href={teacherId ? `/teachers/${teacherId}` : undefined}
      />
      <StatCard title="Цалингийн тооцоо" value={formatMNTCompact(month?.hours?.total_pay ?? 0)} note="Сарын эхнээс өнөөдрийг хүртэл" />
      <StatCard title="Миний ангиуд" value={month?.groups.length ?? 0} note="Хичээллэж буй болон элсэлт авч буй" href="/groups" />
      {next ? (
        <ActionCard
          title="Дараагийн хичээл"
          text={`${next.groups?.code}, ${formatDayMonth(next.starts_at)} ${formatTime(next.starts_at)}, ${next.rooms?.name ?? ""}`}
          href={`/sessions/${next.id}`}
          label="Ирц бүртгэх"
        />
      ) : (
        <ActionCard title="Даалгавар" text="Өөртөө сануулга нэмээрэй" href="/tasks/new" label="Даалгавар нэмэх" />
      )}
    </div>
  );
}

async function Upcoming() {
  const { month } = await myMonth();
  return (
    <Panel
      title="Ойрын хичээлүүд"
      actions={
        <Link href="/schedule" className={linkClasses}>
          Хуваарь
        </Link>
      }
      bodyClassName="p-0"
    >
      <Table>
        <THead>
          <TR>
            <TH>Анги</TH>
            <TH>Танхим</TH>
            <TH>Цаг</TH>
          </TR>
        </THead>
        <TBody>
          {(month?.upcoming ?? []).slice(0, 8).map((s) => (
            <TR key={s.id} className="hover:bg-paper">
              <TD>
                <Link href={`/sessions/${s.id}`} className="font-medium hover:text-accent">
                  {s.groups?.code}
                </Link>
              </TD>
              <TD className="text-ink-muted">{s.rooms?.name}</TD>
              <TD className="tabular">
                {formatDayMonth(s.starts_at)}, {formatTime(s.starts_at)}
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Panel>
  );
}
