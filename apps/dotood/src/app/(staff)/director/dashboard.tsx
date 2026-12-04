import { formatMNT, formatMNTCompact, formatMonth, formatNumber, formatPercent, ubToday } from "@eam/db";
import { cn, focusRing, Panel } from "@eam/ui";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ChartTable } from "@/components/charts/chart-table";
import { SERIES_COLORS } from "@/components/charts/format";
import { ColumnChart } from "@/components/charts/lazy";
import { DialogButton } from "@/components/dialog";
import { KpiTile, Sparkline, type Status, type Trend } from "@/components/kpi-tile";
import { BodySkeleton } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getDirectorDashboard, PERIODS, periodFor, type PeriodKey } from "@/lib/data/director";
import { param, type SearchParams } from "@/lib/data/util";

type Format = "mnt" | "number" | "percent" | "score" | "hours";
type Monthly = Awaited<ReturnType<typeof getDirectorDashboard>>["monthly"][number];

type Metric = {
  key: string;
  label: string;
  format: Format;
  /** Which direction is good news. "neutral": no colour on the change. */
  good: "up" | "down" | "neutral";
  definition: string;
  /** Target (green at or above) and warning line (amber at or above, red below), for rates. */
  target?: [number, number];
  series?: (m: Monthly) => number | null;
};

const METRIC_GROUPS: { title: string; metrics: Metric[] }[] = [
  {
    title: "Санхүү",
    metrics: [
      {
        key: "revenue",
        label: "Орлого",
        format: "mnt",
        good: "up",
        definition: "Хугацаанд төлөгдсөн сургалтын төлбөр.",
        series: (m) => m.revenue,
      },
      {
        key: "expenses",
        label: "Зардал",
        format: "mnt",
        good: "down",
        definition: "Хугацаанд бүртгэсэн зардал (түрээс, цалин, материал...).",
        series: (m) => m.expenses,
      },
      { key: "profit", label: "Ашиг", format: "mnt", good: "up", definition: "Орлого хасах зардал.", series: (m) => Number(m.revenue) - Number(m.expenses) },
      {
        key: "outstanding",
        label: "Авлага",
        format: "mnt",
        good: "down",
        definition: "Үеийн эцэст суралцагчдын төлөөгүй үлдэгдэл.",
      },
      {
        key: "collection_rate",
        label: "Төлбөр цуглуулалт",
        format: "percent",
        good: "up",
        target: [90, 75],
        definition: "Хугацаанд хичээллэж буй ангиудын төлөх ёстой дүнгээс төлөгдсөн хувь.",
      },
    ],
  },
  {
    title: "Суралцагч",
    metrics: [
      {
        key: "active_students",
        label: "Идэвхтэй суралцагч",
        format: "number",
        good: "up",
        definition: "Үеийн эцэст хичээллэж буй ангид бүртгэлтэй суралцагч.",
      },
      {
        key: "new_students",
        label: "Шинэ суралцагч",
        format: "number",
        good: "up",
        definition: "Хугацаанд шинээр бүртгэгдсэн суралцагч.",
        series: (m) => m.new_students,
      },
      {
        key: "new_enrollments",
        label: "Шинэ элсэлт",
        format: "number",
        good: "up",
        definition: "Хугацаанд ангид элссэн тоо.",
        series: (m) => m.new_enrollments,
      },
    ],
  },
  {
    title: "Сургалт",
    metrics: [
      {
        key: "attendance_rate",
        label: "Ирц",
        format: "percent",
        good: "up",
        target: [85, 75],
        definition: "Бүртгэсэн ирцийн ирсэн ба хоцорсон хувь (чөлөөтэйг тооцохгүй).",
        series: (m) => m.attendance_rate,
      },
      {
        key: "fill_rate",
        label: "Ангийн дүүргэлт",
        format: "percent",
        good: "up",
        target: [80, 60],
        definition: "Хичээллэж буй ангиудын суудлын дүүргэлт.",
      },
      { key: "ielts_average", label: "IELTS mock дундаж", format: "score", good: "up", definition: "Хугацаанд өгсөн IELTS mock шалгалтын дундаж оноо." },
    ],
  },
  {
    title: "Багш ба элсэлт",
    metrics: [
      { key: "teaching_hours", label: "Заасан цаг", format: "hours", good: "neutral", definition: "Цуцлагдаагүй хичээлийн нийт цаг." },
      { key: "payroll", label: "Цагийн цалин", format: "mnt", good: "neutral", definition: "Заасан болон нэмэлт цагийн цалингийн тооцоо." },
      { key: "leads", label: "Элсэлтийн хүсэлт", format: "number", good: "up", definition: "Хугацаанд бүртгэсэн сонирхогч." },
      { key: "lead_conversion", label: "Хөрвүүлэлт", format: "percent", good: "up", target: [30, 15], definition: "Тэдгээрээс элссэн болсон хувь." },
    ],
  },
];

function formatValue(value: number | null, format: Format, compact = true) {
  if (value == null) return "—";
  switch (format) {
    case "mnt":
      return compact ? formatMNTCompact(value) : formatMNT(value);
    case "percent":
      return formatPercent(value);
    case "score":
      return formatNumber(value, 1);
    case "hours":
      return `${formatNumber(value)} цаг`;
    default:
      return formatNumber(value);
  }
}

/** The change against the comparison period: percentage points for rates, otherwise a percentage. */
function change(metric: Metric, current: number | null, previous: number | null): { delta: string | null; trend: Trend } {
  if (current == null || previous == null) return { delta: null, trend: "none" };
  const rate = metric.format === "percent" || metric.format === "score";
  if (!rate && previous === 0) return { delta: null, trend: "none" };
  const diff = rate ? current - previous : ((current - previous) / Math.abs(previous)) * 100;
  const flat = Math.abs(diff) < (rate ? 0.05 : 0.5);
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
  const amount = Math.abs(diff)
    .toFixed(rate || Math.abs(diff) < 10 ? 1 : 0)
    .replace(/\.0$/, "");
  const delta = `${sign}${amount}${metric.format === "percent" ? " пп" : rate ? "" : "%"}`;
  if (flat) return { delta, trend: "flat" };
  if (metric.good === "neutral") return { delta, trend: "none" };
  const up = diff > 0;
  return { delta, trend: up === (metric.good === "up") ? "good" : "bad" };
}

function statusOf(metric: Metric, current: number | null): Status {
  if (current == null) return null;
  if (metric.key === "profit") return current >= 0 ? "good" : "bad";
  if (!metric.target) return null;
  return current >= metric.target[0] ? "good" : current >= metric.target[1] ? "watch" : "bad";
}

const num = (v: unknown) => (v == null ? null : Number(v));

/**
 * The director's dashboard: every key number of the academy on one screen, each with its change and a traffic-light
 * status. A tile opens a dialog with the definition and the last twelve months.
 */
export async function DirectorDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params] = await Promise.all([searchParams, connection()]);
  const periodKey = (PERIODS.find((p) => p.key === param(params, "period"))?.key ?? "month") as PeriodKey;
  const period = periodFor(periodKey, ubToday());

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Хугацаа" className="flex flex-wrap gap-1 rounded-full bg-sunken p-1">
          {PERIODS.map((p) => (
            <Link
              key={p.key}
              href={`/director?period=${p.key}`}
              aria-current={p.key === periodKey ? "page" : undefined}
              className={cn(
                "rounded-full px-4 py-1.5 text-[14px] text-ink-muted hover:text-ink",
                p.key === periodKey && "bg-surface font-semibold text-ink shadow-sm",
              )}
            >
              {p.label}
            </Link>
          ))}
        </nav>
        <span className="text-[13px] text-ink-muted">
          {period.label}, {period.compareLabel} харьцуулав
        </span>
      </div>
      <Suspense fallback={<BodySkeleton height={720} />}>
        <Figures period={period} />
      </Suspense>
    </div>
  );
}

async function Figures({ period }: { period: ReturnType<typeof periodFor> }) {
  const [, data] = await withRole(["director"], getDirectorDashboard(period));

  return (
    <>
      {METRIC_GROUPS.map((group) => (
        <section key={group.title}>
          <h2 className="mb-3 text-[15px] font-semibold text-ink">{group.title}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(13.5rem,1fr))] gap-4">
            {group.metrics.map((metric) => {
              const figure = data.kpis.get(metric.key);
              const current = num(figure?.current);
              const previous = num(figure?.previous);
              const { delta, trend } = change(metric, current, previous);
              const series = metric.series ? data.monthly.map((m) => num(metric.series!(m))) : null;
              return (
                <DialogButton
                  key={metric.key}
                  title={metric.label}
                  description={metric.definition}
                  size="lg"
                  triggerClassName={cn("group block h-full w-full cursor-pointer rounded-xl text-left", focusRing)}
                  label={
                    <KpiTile
                      label={metric.label}
                      value={formatValue(current, metric.format)}
                      delta={delta}
                      trend={trend}
                      status={statusOf(metric, current)}
                      sparkline={series ? <Sparkline values={series} /> : undefined}
                      hint={previous != null ? `Өмнө: ${formatValue(previous, metric.format)}` : undefined}
                    />
                  }
                >
                  <MetricDetail metric={metric} current={current} previous={previous} period={period} data={data} series={series} />
                </DialogButton>
              );
            })}
          </div>
        </section>
      ))}

      <div>
        <Panel title="Орлого ба зардал" description="Сүүлийн 12 сар">
          <ColumnChart
            data={data.monthly}
            xKey="month"
            xFormat="month"
            format="mnt"
            height={260}
            series={[
              { key: "revenue", label: "Орлого", color: SERIES_COLORS[0] },
              { key: "expenses", label: "Зардал", color: SERIES_COLORS[1] },
            ]}
          />
          <ChartTable
            data={data.monthly}
            xKey="month"
            xFormat="month"
            format="mnt"
            columns={[
              { key: "revenue", label: "Орлого" },
              { key: "expenses", label: "Зардал" },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}

function MetricDetail({
  metric,
  current,
  previous,
  period,
  data,
  series,
}: {
  metric: Metric;
  current: number | null;
  previous: number | null;
  period: ReturnType<typeof periodFor>;
  data: Awaited<ReturnType<typeof getDirectorDashboard>>;
  series: (number | null)[] | null;
}): ReactNode {
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid grid-cols-2 gap-4">
        <div className="rounded-xl bg-sunken px-4 py-3">
          <dt className="text-[13px] text-ink-muted">{period.label}</dt>
          <dd className="tabular mt-1 text-2xl font-bold">{formatValue(current, metric.format, false)}</dd>
        </div>
        <div className="rounded-xl border border-line px-4 py-3">
          <dt className="text-[13px] text-ink-muted">Харьцуулсан үе</dt>
          <dd className="tabular mt-1 text-2xl font-bold text-ink-muted">{formatValue(previous, metric.format, false)}</dd>
        </div>
      </dl>
      {series ? (
        <section>
          <h3 className="mb-2 text-[15px] font-semibold">Сүүлийн 12 сар</h3>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-[14px] sm:grid-cols-3">
            {data.monthly.map((m, i) => (
              <li key={m.month} className="flex justify-between border-b border-line py-1">
                <span className="text-ink-muted">{formatMonth(m.month)}</span>
                <span className="tabular">{formatValue(series[i] ?? null, metric.format)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
