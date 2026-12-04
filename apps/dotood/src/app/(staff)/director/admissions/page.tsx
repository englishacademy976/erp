import { formatDate, formatNumber, formatPercent, formatTime, leadStageLabels, ubToday, weekdayShort } from "@eam/db";
import { EmptyState, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { BarList } from "@/components/charts/bar-list";
import { ChartTable } from "@/components/charts/chart-table";
import { SERIES_COLORS } from "@/components/charts/format";
import { ColumnChart } from "@/components/charts/lazy";
import { FillMeter } from "@/components/fill-meter";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { withRole } from "@/lib/auth";
import { getAdmissionsDesk } from "@/lib/data/admissions";
import { getRecentEnrollments } from "@/lib/data/dashboard";
import { getDirectorDashboard, getLeadSources, getLeadStages, periodFor, periodParam } from "@/lib/data/director";
import type { SearchParams } from "@/lib/data/util";
import { PeriodTabs } from "../parts";

export const metadata: Metadata = { title: "Элсэлт" };

/** How many people ask, how many join, where they heard of the academy and which classes still have seats. */
export default function DirectorAdmissionsPage({ searchParams }: PageProps<"/director/admissions">) {
  return (
    <>
      <PageHeader title="Элсэлт" description="Хэдэн хүн сонирхож, хэд нь элссэн, хаанаас ирсэн, хаана суудал байна." />
      <Suspense fallback={<BodySkeleton height={720} />}>
        <Admissions searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Admissions({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params] = await Promise.all([searchParams, connection()]);
  const period = periodFor(periodParam(params), ubToday());
  const [, [{ kpis, monthly }, stages, sources, { openGroups }, recent]] = await withRole(
    ["director"],
    Promise.all([getDirectorDashboard(period), getLeadStages(), getLeadSources(), getAdmissionsDesk(), getRecentEnrollments(10)]),
  );
  const figure = (key: string) => {
    const { current, previous } = kpis.get(key) ?? { current: 0, previous: 0 };
    return { value: formatNumber(current), note: `Өмнө нь ${formatNumber(previous)}` };
  };
  const free = openGroups.reduce((sum, g) => sum + g.free, 0);
  const months = monthly.map((m) => ({ month: m.month, joined: m.new_enrollments }));

  return (
    <div className="flex flex-col gap-6">
      <PeriodTabs href="/director/admissions" period={period} />
      <StatStrip
        className="xl:grid-cols-4"
        stats={[
          { label: "Сонирхсон хүн", ...figure("leads") },
          { label: "Ангид элссэн", ...figure("new_enrollments") },
          { label: "Шинээр бүртгүүлсэн суралцагч", ...figure("new_students") },
          { label: "Сул суудал", value: free, note: `${openGroups.length} ангид` },
        ]}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Сар бүр ангид элссэн" description="Сүүлийн 12 сар">
          <ColumnChart data={months} xKey="month" xFormat="month" height={260} series={[{ key: "joined", label: "Элссэн", color: SERIES_COLORS[0] }]} />
          <ChartTable data={months} xKey="month" xFormat="month" format="number" columns={[{ key: "joined", label: "Элссэн" }]} />
        </Panel>
        <Panel title="Хаанаас ирсэн" description="Сүүлийн нэг жилд сонирхсон хүмүүс">
          <BarList items={sources.map((s) => ({ label: s.label, value: s.asked, note: `${formatPercent((s.joined / s.asked) * 100, 0)} нь элссэн` }))} />
        </Panel>
      </div>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel title="Сул суудалтай ангиуд" bodyClassName="p-0">
          {openGroups.length ? (
            <Table>
              <THead>
                <TR>
                  <TH>Анги</TH>
                  <TH>Хуваарь</TH>
                  <TH>Эхэлсэн</TH>
                  <TH className="w-44">Дүүргэлт</TH>
                </TR>
              </THead>
              <TBody>
                {openGroups.map((g) => (
                  <TR key={g.id} className="hover:bg-paper">
                    <TD>
                      <Link href={`/groups/${g.id}`} className="font-medium hover:underline">
                        {g.code}
                      </Link>
                      <span className="block text-xs text-ink-muted">{g.course_name}</span>
                    </TD>
                    <TD className="text-[13px] whitespace-nowrap">
                      {(g.weekdays ?? []).map((d) => weekdayShort[d]).join(", ")} {formatTime(g.start_time)}
                    </TD>
                    <TD className="tabular text-[13px] text-ink-muted">{formatDate(g.start_date)}</TD>
                    <TD>
                      <FillMeter value={g.enrolled ?? 0} max={g.capacity ?? 1} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState title="Бүх анги дүүрсэн байна" />
          )}
        </Panel>
        <div className="flex flex-col gap-6">
          <Panel title="Сонирхсон хүмүүс одоо хаана яваа вэ" description="Бүх бүртгэсэн хүсэлт">
            <BarList items={stages.map((s) => ({ label: leadStageLabels[s.stage], value: Number(s.leads) }))} />
          </Panel>
          <Panel title="Сүүлд элссэн" bodyClassName="px-0 pb-3">
            <ul className="divide-y divide-line">
              {recent.map((e) => (
                <li key={e.id} className="flex items-baseline justify-between gap-3 px-6 py-2.5 text-[14px]">
                  <Link href={`/students/${e.students?.id}`} className="font-medium hover:underline">
                    {e.students?.last_name} {e.students?.first_name}
                  </Link>
                  <span className="tabular text-[13px] whitespace-nowrap text-ink-muted">
                    {e.groups?.code}, {formatDate(e.enrolled_on)}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  );
}
