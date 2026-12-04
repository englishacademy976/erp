import { formatDate } from "@eam/db";
import { cn } from "@eam/ui";
import { FILL, TRACK } from "@/components/visuals";
import { formatBand } from "@/lib/learning";

type Point = { taken_on: string; overall: number };

/**
 * Mock test bands over time: one blue line (2px) with ringed dots, the target as a labelled horizontal line, whole bands
 * as hairline gridlines. Each dot has a larger hit area with the date and band as its tooltip; the list beside the chart
 * is the table view. Drawn on the server as SVG that scales to its container.
 */
export function BandChart(props: { points: Point[]; target: number | null }) {
  // The drawing scales to its container, and its words with it: a narrow place gets a narrower one.
  return (
    <div className="@container">
      <Drawing {...props} width={340} className="@lg:hidden" />
      <Drawing {...props} width={640} className="@max-lg:hidden" />
    </div>
  );
}

function Drawing({ points, target, width: W, className }: { points: Point[]; target: number | null; width: number; className: string }) {
  const H = 240;
  const pad = { top: 20, right: 56, bottom: 30, left: 36 };
  const values = points.map((p) => p.overall).concat(target ?? []);
  const lo = Math.max(0, Math.floor(Math.min(...values) - 0.5));
  const hi = Math.min(9, Math.ceil(Math.max(...values) + 0.5));
  const times = points.map((p) => new Date(`${p.taken_on}T00:00:00Z`).getTime());
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const x = (t: number) => pad.left + (t1 === t0 ? (W - pad.left - pad.right) / 2 : ((t - t0) / (t1 - t0)) * (W - pad.left - pad.right));
  const y = (v: number) => pad.top + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.top - pad.bottom);
  const grid = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(times[i]!).toFixed(1)},${y(p.overall).toFixed(1)}`).join(" ");
  const last = points.at(-1);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={cn("h-auto w-full", className)} role="img" aria-label={`IELTS mock шалгалтын оноо, ${points.length} удаа`}>
      {grid.map((g) => (
        <g key={g}>
          <line x1={pad.left} x2={W - pad.right} y1={y(g)} y2={y(g)} stroke="var(--color-line)" strokeWidth={1} />
          <text x={pad.left - 10} y={y(g)} dy="0.32em" textAnchor="end" className="fill-ink-faint text-[12px] tabular-nums">
            {g}
          </text>
        </g>
      ))}
      {target != null ? (
        <g>
          <line x1={pad.left} x2={W - pad.right} y1={y(target)} y2={y(target)} stroke="var(--color-ink-muted)" strokeWidth={1.5} />
          <text x={W - pad.right + 8} y={y(target)} dy="0.32em" className="fill-ink-muted text-[12px] font-semibold">
            Зорилт
          </text>
        </g>
      ) : null}
      <path d={line} fill="none" stroke="var(--color-chart-blue)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => (
        <g key={`${p.taken_on}-${i}`}>
          <circle cx={x(times[i]!)} cy={y(p.overall)} r={4} fill="var(--color-chart-blue)" stroke="var(--color-card)" strokeWidth={2} />
          <circle cx={x(times[i]!)} cy={y(p.overall)} r={14} fill="transparent">
            <title>{`${formatDate(p.taken_on)}: ${formatBand(p.overall)}`}</title>
          </circle>
        </g>
      ))}
      {last ? (
        <text x={x(times.at(-1)!)} y={y(last.overall) - 12} textAnchor="middle" className="fill-ink text-[13px] font-semibold tabular-nums">
          {formatBand(last.overall)}
        </text>
      ) : null}
      {points.length > 1 ? (
        <>
          <text x={pad.left} y={H - 8} className="fill-ink-faint text-[12px]">
            {formatDate(points[0]!.taken_on)}
          </text>
          <text x={W - pad.right} y={H - 8} textAnchor="end" className="fill-ink-faint text-[12px]">
            {formatDate(last!.taken_on)}
          </text>
        </>
      ) : null}
    </svg>
  );
}

/** The latest mock's four skills as short bars on the 0–9 scale, with the target band as a tick on each. */
export function SkillBars({
  result,
  target,
}: {
  result: { listening: number | null; reading: number | null; writing: number | null; speaking: number | null };
  target: number | null;
}) {
  const skills = [
    { label: "Сонсгол", value: result.listening, tone: "red" },
    { label: "Унших", value: result.reading, tone: "yellow" },
    { label: "Бичих", value: result.writing, tone: "blue" },
    { label: "Ярих", value: result.speaking, tone: "green" },
  ] as const;
  return (
    <ul className="flex flex-col gap-3.5">
      {skills.map((s) => (
        <li key={s.label} className="grid grid-cols-[72px_minmax(0,1fr)_36px] items-center gap-3 text-[14px]">
          <span className="text-ink-muted">{s.label}</span>
          <span className={cn("relative h-2.5 rounded-full", TRACK[s.tone])}>
            {s.value != null ? (
              <span className={cn("absolute inset-y-0 left-0 rounded-full", FILL[s.tone])} style={{ width: `${(Number(s.value) / 9) * 100}%` }} />
            ) : null}
            {target != null ? (
              <span aria-hidden className="absolute -inset-y-1 w-0.5 rounded-full bg-ink-muted" style={{ left: `calc(${(target / 9) * 100}% - 1px)` }} />
            ) : null}
          </span>
          <span className="text-right font-semibold text-ink">{formatBand(s.value)}</span>
        </li>
      ))}
    </ul>
  );
}
