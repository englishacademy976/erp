import { formatDate, formatMNT, formatMNTCompact, formatNumber, formatPercent, leadStageLabels, programLabels } from "@eam/db";
import { linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import Link from "next/link";
import { Suspense } from "react";
import { BarList } from "@/components/charts/bar-list";
import { ChartTable } from "@/components/charts/chart-table";
import { SERIES_COLORS } from "@/components/charts/format";
import { ColumnChart, TrendChart } from "@/components/charts/lazy";
import { BodySkeleton } from "@/components/page-header";
import { ActionCard, StatCard } from "@/components/stat-card";
import { getDashboardStats, getRecentEnrollments } from "@/lib/data/dashboard";
import type { SearchParams } from "@/lib/data/util";
import { CalendarCard, DeniedNotice, HomeGrid, TilesSkeleton, TodayCard } from "@/views/home";

/**
 * 3. The training office's home, laid out like the reference: figure tiles and a green call-to-action on the left with
 * the latest enrolments under them, the month calendar and the to-do list on the right, then today's timetable and the
 * charts. The page checks the role before any of this renders.
 */
export function OfficeDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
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
              <LatestEnrolments />
            </Suspense>
          </>
        }
        side={
          <Suspense fallback={<BodySkeleton height={880} />}>
            <CalendarCard searchParams={searchParams} home="/office" />
          </Suspense>
        }
      />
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

async function Tiles() {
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
        tone={s.outstanding > 0 ? "negative" : undefined}
      />
      <ActionCard title="Шинэ суралцагч" text="Бүртгээд шууд ангид элсүүлье" href="/students/new" label="Суралцагч бүртгэх" />
    </div>
  );
}

async function LatestEnrolments() {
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

async function Charts() {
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
