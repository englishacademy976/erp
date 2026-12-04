import { formatMNT, formatMNTCompact, formatMonth, formatNumber, formatPercent, ubToday } from "@eam/db";
import { cn, focusRing, focusRingInset, Panel } from "@eam/ui";
import { CircleCheck, ChevronRight } from "lucide-react";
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
import { countDebtors, getClassWatch, getDirectorDashboard, getTeacherWatch, periodFor, periodParam, type Period } from "@/lib/data/director";
import type { SearchParams } from "@/lib/data/util";
import { TodayCard } from "@/views/home";
import { PeriodTabs, VERDICT_LOOK } from "./parts";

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
        label: "Дутуу төлбөр",
        format: "mnt",
        good: "down",
        definition: "Үеийн эцэст суралцагчдын төлөөгүй үлдэгдэл. Ангиа орхисон хүмүүс ороогүй.",
      },
      {
        key: "collection_rate",
        label: "Төлөлт",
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
      { key: "ielts_average", label: "IELTS дундаж оноо", format: "score", good: "up", definition: "Хугацаанд өгсөн IELTS mock шалгалтын дундаж оноо." },
    ],
  },
  {
    title: "Багш ба элсэлт",
    metrics: [
      { key: "teaching_hours", label: "Заасан цаг", format: "hours", good: "neutral", definition: "Цуцлагдаагүй хичээлийн нийт цаг." },
      { key: "payroll", label: "Цагийн цалин", format: "mnt", good: "neutral", definition: "Заасан болон нэмэлт цагийн цалингийн тооцоо." },
      { key: "leads", label: "Сонирхсон хүн", format: "number", good: "up", definition: "Хугацаанд бүртгэсэн элсэлтийн хүсэлт." },
      { key: "lead_conversion", label: "Элссэн хувь", format: "percent", good: "up", target: [30, 15], definition: "Сонирхсон хүмүүсээс элссэн нь." },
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

/** The change against the comparison period: the difference itself for rates, otherwise a percentage. */
function change(metric: Metric, current: number | null, previous: number | null): { delta: string | null; trend: Trend } {
  if (current == null || previous == null) return { delta: null, trend: "none" };
  const rate = metric.format === "percent" || metric.format === "score";
  if (!rate && previous === 0) return { delta: null, trend: "none" };
  const diff = rate ? current - previous : ((current - previous) / Math.abs(previous)) * 100;
  // Differences too small to mean anything are not shown as good or bad news.
  if (Math.abs(diff) < (metric.format === "score" ? 0.1 : 1)) return { delta: "Хэвээр", trend: "flat" };
  const sign = diff > 0 ? "+" : "−";
  const amount = Math.abs(diff)
    .toFixed(rate || Math.abs(diff) < 10 ? 1 : 0)
    .replace(/\.0$/, "");
  const delta = `${sign}${amount}${rate ? "" : "%"}`;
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
 * The director's dashboard: first what needs attention, in words, then every key number of the academy with its change and a
 * traffic-light status (a tile opens a dialog with the definition and the last twelve months), and today's lessons.
 */
export async function DirectorDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params] = await Promise.all([searchParams, connection()]);
  const today = ubToday();
  const period = periodFor(periodParam(params), today);

  return (
    <div className="flex flex-col gap-8">
      <Suspense fallback={<BodySkeleton height={260} />}>
        <Attention last30={periodFor("days", today)} />
      </Suspense>
      <PeriodTabs href="/director" period={period} />
      <Suspense fallback={<BodySkeleton height={720} />}>
        <Figures period={period} />
      </Suspense>
      <Suspense fallback={<BodySkeleton height={420} />}>
        <TodayCard />
      </Suspense>
    </div>
  );
}

/** What the director would want to hear first, each line leading to its page. */
async function Attention({ last30 }: { last30: Period }) {
  const [, [classes, teachers, debtors]] = await withRole(
    ["director"],
    Promise.all([getClassWatch(), getTeacherWatch(last30.from, last30.to, last30.prevFrom, last30.prevTo), countDebtors()]),
  );
  const unmarked = teachers.filter((t) => t.unmarked);
  const items: { href: string; tone: string; title: string; text: string }[] = [
    ...classes
      .filter((c) => c.verdict === "down")
      .map((c) => ({
        href: `/groups/${c.group_id}`,
        tone: VERDICT_LOOK.down.line,
        title: `${c.code} анги уналттай байна`,
        text: [c.teacher ?? "Багшгүй", ...c.reasons].join(". "),
      })),
  ];
  if (unmarked.length)
    items.push({
      href: "/director/teachers",
      tone: VERDICT_LOOK.watch.line,
      title: `${unmarked.reduce((sum, t) => sum + t.unmarked, 0)} хичээлийн ирц бүртгээгүй`,
      text: unmarked.map((t) => `${t.name} (${t.unmarked})`).join(", "),
    });
  if (debtors)
    items.push({
      href: "/finance?tab=debtors",
      tone: VERDICT_LOOK.watch.line,
      title: `${debtors} суралцагч төлбөрийн үлдэгдэлтэй`,
      text: "Хэн хэдэн төгрөг төлөөгүйг харах",
    });

  return (
    <Panel title="Анхаарах зүйлс" bodyClassName="p-0">
      {items.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((item) => (
            <li key={item.title}>
              <Link href={item.href} className={cn("flex items-center gap-4 px-6 py-3.5 transition-colors last:rounded-b-xl hover:bg-paper", focusRingInset)}>
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full bg-current", item.tone)} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold text-ink">{item.title}</span>
                  <span className="block text-[13px] text-ink-muted">{item.text}</span>
                </span>
                <ChevronRight className="size-5 shrink-0 text-ink-faint" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2.5 px-6 pb-6 text-[15px] text-positive">
          <CircleCheck className="size-5" aria-hidden />
          Бүх зүйл хэвийн байна.
        </p>
      )}
    </Panel>
  );
}

async function Figures({ period }: { period: Period }) {
  const [, data] = await withRole(["director"], getDirectorDashboard(period));

  return (
    <>
      {METRIC_GROUPS.map((group) => (
        <section key={group.title}>
          <h2 className="mb-3 text-[15px] font-semibold text-ink">{group.title}</h2>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(13.25rem,1fr))] gap-4">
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
                      // Without this month: it has only begun, and would look like a fall.
                      sparkline={series ? <Sparkline values={series.slice(0, -1)} className="w-20 shrink-0" /> : undefined}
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
  period: Period;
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
