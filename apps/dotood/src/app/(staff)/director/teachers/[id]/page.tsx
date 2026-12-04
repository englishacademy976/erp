import { employmentLabels, formatDate, formatMNT, formatTime, weekdayShort, workLogLabels } from "@eam/db";
import { buttonClasses, EmptyState, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChartTable } from "@/components/charts/chart-table";
import { SERIES_COLORS } from "@/components/charts/format";
import { ColumnChart } from "@/components/charts/lazy";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { withRole } from "@/lib/auth";
import { getClassWatch } from "@/lib/data/director";
import { getTeacher } from "@/lib/data/teachers";
import { hours } from "@/views/home";
import { ClassList, TeacherName } from "../../parts";

export const metadata: Metadata = { title: "Багш" };

/** One teacher, to read: hours month by month, how their classes are doing, and the extra work behind the hours. */
export default function DirectorTeacherPage({ params }: PageProps<"/director/teachers/[id]">) {
  return (
    <Suspense fallback={<BodySkeleton height={720} />}>
      <Teacher params={params} />
    </Suspense>
  );
}

async function Teacher({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [, [data, watched]] = await withRole(["director"], Promise.all([getTeacher(id), getClassWatch()]));
  if (!data) notFound();
  const { teacher: t, monthly, logs, shifts } = data;
  const classes = watched.filter((c) => c.teacher_id === id);
  const current = monthly.at(-1) ?? { teaching: 0, extra: 0 };
  const last = monthly.at(-2) ?? { teaching: 0, extra: 0 };

  return (
    <>
      <PageHeader
        title={<TeacherName name={t.full_name} color={t.color} className="gap-3" />}
        description={`${employmentLabels[t.employment]} багш`}
        actions={
          <Link href="/director/teachers" className={buttonClasses({ variant: "secondary" })}>
            Бүх багш
          </Link>
        }
      />
      <div className="flex flex-col gap-6">
        <StatStrip
          className="xl:grid-cols-4"
          stats={[
            { label: "Энэ сард", value: hours(current.teaching + current.extra), note: `${hours(current.teaching)} заасан, ${hours(current.extra)} нэмэлт` },
            { label: "Өмнөх сард", value: hours(last.teaching + last.extra), note: `${hours(last.teaching)} заасан, ${hours(last.extra)} нэмэлт` },
            { label: "Өмнөх сарын хөлс", value: formatMNT((last.teaching + last.extra) * t.hourly_rate), note: `Нэг цаг ${formatMNT(t.hourly_rate)}` },
            { label: "Одоогийн анги", value: classes.length, note: `${classes.reduce((sum, c) => sum + c.students, 0)} суралцагч` },
          ]}
        />

        <Panel
          title="Ангиуд нь ямар байна"
          description="Сүүлийн 4 долоо хоногийг өмнөх 4 долоо хоногтой харьцуулсан. Шугам нь 8 долоо хоногийн ирц."
          bodyClassName="p-0"
        >
          {classes.length ? <ClassList classes={classes} teacher={false} /> : <EmptyState title="Одоо хичээллэж буй анги алга" />}
        </Panel>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
          <Panel title="Сар бүр ажилласан цаг" description="Сүүлийн 6 сар">
            <ColumnChart
              data={monthly}
              xKey="month"
              xFormat="month"
              format="hours"
              height={260}
              series={[
                { key: "teaching", label: "Заасан", color: SERIES_COLORS[0] },
                { key: "extra", label: "Нэмэлт", color: SERIES_COLORS[1] },
              ]}
            />
            <ChartTable
              data={monthly}
              xKey="month"
              xFormat="month"
              format="hours"
              columns={[
                { key: "teaching", label: "Заасан" },
                { key: "extra", label: "Нэмэлт" },
              ]}
            />
            {shifts.length ? (
              <p className="mt-4 text-[13px] text-ink-muted">
                Ажиллах цаг: {shifts.map((s) => `${weekdayShort[s.weekday]} ${formatTime(s.start_time)}–${formatTime(s.end_time)}`).join(", ")}
              </p>
            ) : null}
          </Panel>

          <Panel title="Нэмэлт ажил" description="Сүүлийн 90 хоног" bodyClassName="p-0">
            {logs.length ? (
              <div className="max-h-96 overflow-y-auto">
                <Table>
                  <THead>
                    <TR>
                      <TH>Огноо</TH>
                      <TH>Ажил</TH>
                      <TH className="text-right">Цаг</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {logs.map((l) => (
                      <TR key={l.id}>
                        <TD className="tabular py-2.5">{formatDate(l.work_date)}</TD>
                        <TD className="text-[13px]">
                          {workLogLabels[l.kind]}
                          {l.note ? <span className="block text-xs text-ink-muted">{l.note}</span> : null}
                        </TD>
                        <TD className="tabular text-right">{hours(Number(l.hours))}</TD>
                      </TR>
                    ))}
                  </TBody>
                </Table>
              </div>
            ) : (
              <EmptyState title="Нэмэлт ажил бүртгээгүй" />
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
