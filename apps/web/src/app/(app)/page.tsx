import {
  formatDate,
  formatDayMonth,
  formatMNT,
  formatMNTCompact,
  formatNumber,
  formatPercent,
  formatTime,
  leadStageLabels,
  programLabels,
  ubParts,
  ubToday,
  weekdayLabels,
} from "@eam/db";
import { linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarList } from "@/components/charts/bar-list";
import { ChartTable } from "@/components/charts/chart-table";
import { SERIES_COLORS } from "@/components/charts/format";
import { ColumnChart, TrendChart } from "@/components/charts/lazy";
import { DayTimeline } from "@/components/day-timeline";
import { MonthCalendar } from "@/components/month-calendar";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { ActionCard, StatCard } from "@/components/stat-card";
import { TaskList } from "@/components/task-list";
import { isManager, requireUser } from "@/lib/auth";
import { getCalendarMarks, getDashboardStats, getDaySessions, getMyTasks, getRecentEnrollments, getTeacherMonth } from "@/lib/data/dashboard";
import { param, type SearchParams } from "@/lib/data/util";
import { DirectorDashboard } from "@/views/director";

export const metadata: Metadata = { title: "Хянах самбар" };

const hours = (n: number | null | undefined) => `${formatNumber(n ?? 0, 1).replace(/\.0$/, "")} цаг`;

/** Home: the director gets the academy-wide figures dashboard; everyone else the office or teacher dashboard. */
export default function DashboardPage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Хянах самбар" />
          <BodySkeleton height={640} />
        </>
      }
    >
      <RoleHome searchParams={searchParams} />
    </Suspense>
  );
}

async function RoleHome({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const user = await requireUser();
  if (user.role !== "director") return <OfficeDashboard searchParams={searchParams} />;
  return (
    <>
      <PageHeader
        title="Захирлын самбар"
        description={
          <Suspense fallback=" ">
            <Greeting />
          </Suspense>
        }
      />
      <Suspense fallback={null}>
        <DeniedNotice searchParams={searchParams} />
      </Suspense>
      <DirectorDashboard searchParams={searchParams} />
    </>
  );
}

/**
 * The dashboard, laid out like the reference: figure tiles and a green call-to-action on the left with the latest
 * enrolments under them, and one card on the right holding the month calendar and the to-do list. Today's timetable
 * and the charts follow. Every section streams in on its own, so the quick ones show first.
 */
function OfficeDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <PageHeader
        title="Хянах самбар"
        description={
          <Suspense fallback=" ">
            <Greeting />
          </Suspense>
        }
      />
      <Suspense fallback={null}>
        <DeniedNotice searchParams={searchParams} />
      </Suspense>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Suspense fallback={<TilesSkeleton />}>
            <Tiles />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={480} />}>
            <LatestTable />
          </Suspense>
        </div>
        <Suspense fallback={<BodySkeleton height={880} />}>
          <CalendarCard searchParams={searchParams} />
        </Suspense>
      </div>

      <div className="mt-6 flex flex-col gap-6">
        <Suspense fallback={<BodySkeleton height={420} />}>
          <TodayCard />
        </Suspense>
        <Suspense fallback={null}>
          <Charts />
        </Suspense>
      </div>
    </>
  );
}

async function Greeting() {
  const user = await requireUser();
  const now = new Date();
  return (
    <>
      {formatDate(now)}, {weekdayLabels[ubParts(now).weekday]} гараг. Сайн байна уу, {user.fullName}.
    </>
  );
}

async function DeniedNotice({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  if (params.denied !== "1") return null;
  return (
    <p role="status" className="mb-6 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[14px] text-warning">
      Танд тэр хуудсыг үзэх эрх байхгүй тул хянах самбар руу буцаалаа.
    </p>
  );
}

async function Tiles() {
  const user = await requireUser();
  if (user.role === "teacher") {
    const month = user.teacherId ? await getTeacherMonth(user.teacherId) : null;
    const next = month?.upcoming[0];
    return (
      <div className="grid gap-6 sm:grid-cols-2">
        <StatCard
          title="Энэ сард заасан"
          value={hours(month?.hours?.teaching_hours)}
          note={`${month?.hours?.sessions ?? 0} хичээл, нэмэлт ${hours(month?.hours?.extra_hours)}`}
          href={user.teacherId ? `/teachers/${user.teacherId}` : undefined}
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

  const { summary: s } = await getDashboardStats();
  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <StatCard title="Суралцагчид" value={formatNumber(s.active_students)} note={`+${s.new_students_month} энэ сард бүртгэгдсэн`} href="/students" />
      <StatCard
        title="Энэ сарын орлого"
        value={formatMNTCompact(s.revenue_month)}
        note={`Өмнөх сар ${formatMNTCompact(s.revenue_prev_month)}`}
        href="/finance"
      />
      <StatCard
        title="Төлөгдөөгүй төлбөр"
        value={formatMNTCompact(s.outstanding)}
        note="Авлагатай суралцагчдын нийт үлдэгдэл"
        href="/finance?tab=debtors"
        tone="negative"
      />
      {isManager(user.role) ? (
        <ActionCard title="Шинэ суралцагч" text="Бүртгээд шууд ангид элсүүлье" href="/students/new" label="Суралцагч бүртгэх" />
      ) : (
        <ActionCard title="Төлбөр" text="Сургалтын төлбөрийг бүртгэе" href="/finance/payments/new" label="Төлбөр бүртгэх" />
      )}
    </div>
  );
}

async function LatestTable() {
  const user = await requireUser();
  if (user.role === "teacher") {
    const month = user.teacherId ? await getTeacherMonth(user.teacherId) : null;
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

  const rows = await getRecentEnrollments(8);
  return (
    <Panel
      title="Шинэ элсэлт"
      actions={
        <Link href="/students" className={linkClasses}>
          Бүгд
        </Link>
      }
      bodyClassName="p-0"
    >
      <Table>
        <THead>
          <TR>
            <TH>Нэр</TH>
            <TH>Анги</TH>
            <TH>Огноо ↓</TH>
          </TR>
        </THead>
        <TBody>
          {rows.map((e) => (
            <TR key={e.id} className="hover:bg-paper">
              <TD>
                <Link href={`/students/${e.students?.id}`} className="font-medium hover:text-accent">
                  {e.students?.last_name} {e.students?.first_name}
                </Link>
              </TD>
              <TD className="text-ink-muted">{e.groups?.code}</TD>
              <TD className="tabular">{formatDate(e.enrolled_on)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Panel>
  );
}

async function CalendarCard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const today = ubToday();
  const cal = param(params, "cal");
  const month = cal && /^\d{4}-\d{2}$/.test(cal) ? `${cal}-01` : `${today.slice(0, 7)}-01`;
  const [marked, tasks] = await Promise.all([getCalendarMarks(month, user), getMyTasks(user.id)]);

  return (
    <section className="rounded-xl border border-line bg-surface px-6 pt-5 pb-6 xl:self-start">
      <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.01em]">Хуанли</h2>
      <MonthCalendar month={month} today={today} marked={marked} monthHref={(m) => `/?cal=${m}`} />
      <div className="mt-7 mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Хийх ажлууд</h2>
        <Link href="/tasks/new" className={linkClasses}>
          Нэмэх
        </Link>
      </div>
      <TaskList tasks={tasks} showDue today={today} empty="Хийх ажил алга. “Нэмэх” дээр дарж сануулга үүсгээрэй." />
    </section>
  );
}

async function TodayCard() {
  const user = await requireUser();
  const teacherId = user.role === "teacher" ? (user.teacherId ?? undefined) : undefined;
  const day = await getDaySessions(undefined, teacherId);
  const now = new Date();
  if (teacherId && !day.sessions.length) return null;
  return (
    <Panel
      title={teacherId ? "Өнөөдрийн миний хичээлүүд" : "Өнөөдрийн хичээлүүд"}
      description={`${day.sessions.length} хичээл. Өнгө нь багшийг заана; хичээл дээр дарж ирц бүртгэнэ.`}
      actions={
        <Link href="/schedule" className={linkClasses}>
          7 хоногийн хуваарь
        </Link>
      }
    >
      <DayTimeline sessions={day.sessions} rooms={day.rooms} now={now} showAllRooms={!teacherId} />
    </Panel>
  );
}

async function Charts() {
  const user = await requireUser();
  if (user.role === "teacher") return null;
  const stats = await getDashboardStats();
  const lastFull = stats.revenue.at(-2);

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          className="xl:col-span-2"
          title="Орлого ба зардал"
          description={
            lastFull
              ? `Сүүлийн 12 сар. ${Number(lastFull.month.slice(5, 7))}-р сарын цэвэр ашиг ${formatMNT(lastFull.revenue - lastFull.expenses)}.`
              : undefined
          }
        >
          <ColumnChart
            data={stats.revenue}
            xKey="month"
            xFormat="month"
            format="mnt"
            series={[
              { key: "revenue", label: "Орлого", color: SERIES_COLORS[0] },
              { key: "expenses", label: "Зардал", color: SERIES_COLORS[1] },
            ]}
          />
          <ChartTable
            data={stats.revenue}
            xKey="month"
            xFormat="month"
            format="mnt"
            columns={[
              { key: "revenue", label: "Орлого" },
              { key: "expenses", label: "Зардал" },
            ]}
          />
        </Panel>
        <Panel title="Хөтөлбөрөөр орлого" description="Сүүлийн 12 сар">
          <BarList format="mnt" items={stats.programs.map((p) => ({ label: programLabels[p.program], value: p.revenue }))} />
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title="Ирцийн хувь" description={`7 хоног бүрээр. Сүүлийн 30 хоногт ${formatPercent(stats.summary.attendance_rate)}.`}>
          <TrendChart
            data={stats.attendance}
            xKey="week"
            xFormat="week"
            format="percent"
            domain={[70, 100]}
            series={[{ key: "rate", label: "Ирц", color: SERIES_COLORS[0] }]}
          />
          <ChartTable data={stats.attendance} xKey="week" xFormat="week" format="percent" columns={[{ key: "rate", label: "Ирц" }]} />
        </Panel>
        <Panel title="Шинэ элсэлт" description="Сар бүр ангид бүртгэсэн">
          <ColumnChart
            data={stats.enrollments}
            xKey="month"
            xFormat="month"
            format="number"
            height={240}
            series={[{ key: "enrollments", label: "Элсэлт", color: SERIES_COLORS[0] }]}
          />
          <ChartTable data={stats.enrollments} xKey="month" xFormat="month" format="number" columns={[{ key: "enrollments", label: "Элсэлт" }]} />
        </Panel>
        <Panel title="IELTS mock дундаж" description="Сар бүрийн дундаж band">
          <TrendChart
            data={stats.ielts}
            xKey="month"
            xFormat="month"
            format="score"
            domain={[4, 8]}
            series={[{ key: "avg_overall", label: "Дундаж", color: SERIES_COLORS[0] }]}
          />
          <ChartTable data={stats.ielts} xKey="month" xFormat="month" format="score" columns={[{ key: "avg_overall", label: "Дундаж band" }]} />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel
          title="Багш нарын цаг"
          description="Энэ сар, заасан ба нэмэлт"
          actions={
            <Link href="/teachers" className={linkClasses}>
              Бүгд
            </Link>
          }
        >
          <BarList
            format="hours"
            items={stats.hours.slice(0, 8).map((h) => ({
              label: h.full_name,
              value: h.teaching_hours + h.extra_hours,
              href: `/teachers/${h.teacher_id}`,
              note: formatMNTCompact(h.total_pay),
            }))}
          />
        </Panel>
        <Panel
          title="Хамгийн их авлагатай"
          actions={
            <Link href="/finance?tab=debtors" className={linkClasses}>
              Бүгд
            </Link>
          }
          bodyClassName="p-0"
        >
          <Table>
            <TBody>
              {stats.debtors.map((d) => (
                <TR key={d.student_id} className="hover:bg-paper">
                  <TD>
                    <Link href={`/students/${d.student_id}`} className="font-medium hover:text-accent">
                      {d.last_name} {d.first_name}
                    </Link>
                    <span className="tabular block text-xs text-ink-muted">{d.phone ?? d.code}</span>
                  </TD>
                  <TD className="tabular text-right font-medium text-negative">{formatMNT(d.balance)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Panel>
        <Panel
          title="Элсэлтийн явц"
          description="Хүсэлтүүд үе шатаар"
          actions={
            <Link href="/leads" className={linkClasses}>
              Нээх
            </Link>
          }
        >
          <BarList items={stats.funnel.map((f) => ({ label: leadStageLabels[f.stage], value: f.leads }))} />
        </Panel>
      </div>
    </>
  );
}

function TilesSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <BodySkeleton key={i} height={164} />
      ))}
    </div>
  );
}
