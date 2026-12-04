import { addDays, formatDayMonth, formatNumber, isoWeekday, weekdayShort } from "@eam/db";
import { cn } from "@eam/ui";
import type { VocabDay, VocabPlan } from "@/lib/data";

// The pictures of the Growth page, drawn on the server. Every one of them says in words what it shows.

const dateOf = (plan: VocabPlan, day: number) => addDays(plan.start_date, day - 1);

/** The last seven days of words (in the first week, those to come too), each a column that fills as its words become known. */
export function WordWeek({ days, plan }: { days: VocabDay[]; plan: VocabPlan }) {
  const first = Math.max(1, plan.day_no - 6);
  const week = Array.from({ length: 7 }, (_, i) => first + i);
  return (
    <ol className="flex gap-2 sm:gap-3" aria-label="Сүүлийн өдрүүдийн үг">
      {week.map((n) => {
        const d = days.find((day) => day.day_no === n);
        const today = n === plan.day_no;
        const share = d?.total ? d.known / d.total : 0;
        return (
          <li key={n} className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center" title={d ? `${d.known}/${d.total} үг` : undefined}>
            <span className={cn("text-[14px] font-semibold", d?.known ? "text-ink" : "text-ink-faint")}>{d ? d.known : " "}</span>
            <span aria-hidden className={cn("relative h-28 w-full max-w-12 overflow-hidden rounded-[14px]", d ? "bg-chart-yellow/20" : "bg-sunken")}>
              <span
                className={cn("absolute inset-x-0 bottom-0 rounded-[14px]", share >= 1 ? "bg-chart-green" : "bg-chart-yellow")}
                style={{ height: `${share * 100}%` }}
              />
            </span>
            <span className={cn("rounded-full px-2 py-0.5 text-[13px]", today ? "bg-accent-mid font-semibold text-accent-ink" : "text-ink-muted")}>
              {weekdayShort[isoWeekday(dateOf(plan, n))]}
              {today ? <span className="sr-only">, өнөөдөр</span> : null}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const W = 720;
const H = 250;
const PAD = { top: 16, right: 92, bottom: 28, left: 8 };

/** The words known against the words given, day by day since the plan began. */
export function WordCurve({ days, plan, growth }: { days: VocabDay[]; plan: VocabPlan; growth: { day: string; learned: number }[] }) {
  const given = [0];
  const known = [0];
  const totals = new Map(days.map((d) => [d.day_no, d.total]));
  for (let n = 1; n <= plan.day_no; n++) {
    given.push(given[n - 1]! + (totals.get(n) ?? 0));
    const date = dateOf(plan, n);
    known.push(growth.filter((g) => g.day <= date).reduce((sum, g) => sum + g.learned, 0));
  }
  const top = Math.max(given.at(-1)!, known.at(-1)!, plan.words_per_day);
  const x = (i: number) => PAD.left + (i / plan.day_no) * (W - PAD.left - PAD.right);
  const y = (v: number) => PAD.top + (1 - v / top) * (H - PAD.top - PAD.bottom);
  const line = (values: number[]) => values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("");
  // The two names stand at the ends of their lines, and make room for each other.
  const ends = { given: y(given.at(-1)!), known: y(known.at(-1)!) };
  if (Math.abs(ends.given - ends.known) < 38) ends.known = Math.min(H - PAD.bottom, ends.given + 38);
  const step = (W - PAD.left - PAD.right) / plan.day_no;

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Өгсөн ${formatNumber(given.at(-1))} үгээс ${formatNumber(known.at(-1))} үгийг мэддэг`}
      className="h-auto w-full"
    >
      <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} className="stroke-line-strong" />
      <path d={`${line(known)}L${x(plan.day_no)} ${y(0)}L${x(0)} ${y(0)}Z`} className="fill-accent/15" />
      <path d={line(given)} fill="none" strokeWidth="2" className="stroke-line-strong" />
      <path d={line(known)} fill="none" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" className="stroke-accent" />
      <circle cx={x(plan.day_no)} cy={y(known.at(-1)!)} r="6" strokeWidth="3" className="fill-accent stroke-card" />
      {(["given", "known"] as const).map((k) => (
        <text key={k} x={W - PAD.right + 14} y={ends[k] + 2} className={cn("text-[17px] font-semibold", k === "known" ? "fill-accent-ink" : "fill-ink-muted")}>
          {formatNumber((k === "known" ? known : given).at(-1))}
          <tspan x={W - PAD.right + 14} dy="16" className="fill-ink-muted text-[13px] font-normal">
            {k === "known" ? "мэддэг" : "өгсөн"}
          </tspan>
        </text>
      ))}
      <text x={PAD.left} y={H - 6} className="fill-ink-muted text-[13px]">
        {formatDayMonth(plan.start_date)}
      </text>
      <text x={W - PAD.right} y={H - 6} textAnchor="end" className="fill-ink-muted text-[13px]">
        Өнөөдөр
      </text>
      {known.slice(1).map((v, i) => (
        <rect key={i} x={x(i + 1) - step / 2} y={0} width={step} height={H} className="fill-transparent hover:fill-accent/10">
          <title>{`${formatDayMonth(dateOf(plan, i + 1))}: ${formatNumber(v)} үг мэддэг, ${formatNumber(given[i + 1])} үг өгсөн`}</title>
        </rect>
      ))}
    </svg>
  );
}

const MONTH = 30;

/** The whole plan, a square a day: finished, begun, missed or still to come. A row is a month. */
export function DayMap({ days, plan }: { days: VocabDay[]; plan: VocabPlan }) {
  const byDay = new Map(days.map((d) => [d.day_no, d]));
  const months = Array.from({ length: Math.ceil(plan.total_days / MONTH) }, (_, m) => m);
  return (
    <div>
      <ol className="flex flex-col gap-1.5" aria-label={`${plan.total_days} өдрөөс ${plan.days_done} өдрийг бүтэн цээжилсэн`}>
        {months.map((m) => (
          <li key={m} className="flex items-center gap-3">
            <span className="w-12 shrink-0 text-[13px] text-ink-muted">{m + 1}-р сар</span>
            <span className="grid flex-1 grid-cols-30 gap-1">
              {Array.from({ length: Math.min(MONTH, plan.total_days - m * MONTH) }, (_, i) => {
                const n = m * MONTH + i + 1;
                const d = byDay.get(n);
                const done = d ? d.completed_on != null || (d.total > 0 && d.known >= d.total) : false;
                return (
                  <span
                    key={n}
                    title={d ? `${n}-р өдөр: ${d.known}/${d.total} үг` : `${n}-р өдөр, ${formatDayMonth(dateOf(plan, n))}`}
                    className={cn(
                      "aspect-square rounded-[4px]",
                      done ? "bg-chart-green" : d?.known ? "bg-chart-yellow" : d && n < plan.day_no ? "bg-chart-red" : "bg-sunken",
                      n === plan.day_no && "ring-2 ring-accent-ink ring-offset-1 ring-offset-card",
                    )}
                  />
                );
              })}
            </span>
          </li>
        ))}
      </ol>
      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 pl-[60px] text-[13px] text-ink-muted">
        {[
          ["bg-chart-green", "Бүтэн цээжилсэн"],
          ["bg-chart-yellow", "Дутуу"],
          ["bg-chart-red", "Хийгээгүй"],
        ].map(([tone, label]) => (
          <li key={label} className="flex items-center gap-2">
            <span aria-hidden className={cn("size-3 rounded-[4px]", tone)} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}
