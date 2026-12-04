import { cn } from "@eam/ui";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { ReactNode } from "react";

export type Trend = "good" | "bad" | "flat" | "none";
export type Status = "good" | "watch" | "bad" | null;

const STATUS_DOT: Record<Exclude<Status, null>, { className: string; label: string }> = {
  good: { className: "bg-positive", label: "Хэвийн" },
  watch: { className: "bg-warning", label: "Анхаарах" },
  bad: { className: "bg-negative", label: "Муу" },
};

/** A tiny line of the last months, drawn as plain SVG on the server (no chart library for a sparkline). */
export function Sparkline({ values, className }: { values: (number | null)[]; className?: string }) {
  const points = values.map((v) => (v == null ? null : Number(v)));
  const known = points.filter((v): v is number => v != null);
  if (known.length < 2) return null;
  const min = Math.min(...known);
  const max = Math.max(...known);
  const span = max - min || 1;
  const x = (i: number) => (i / (points.length - 1)) * 100;
  const y = (v: number) => 26 - ((v - min) / span) * 22;
  const path = points
    .map((v, i) => (v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
    .filter(Boolean)
    .join(" ");
  const lastIndex = points.length - 1 - [...points].reverse().findIndex((v) => v != null);
  const last = points[lastIndex]!;
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={cn("h-8 w-28 overflow-visible text-accent", className)} aria-hidden>
      <polyline points={path} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={x(lastIndex)} cy={y(last)} r="2.5" fill="currentColor" />
    </svg>
  );
}

/**
 * One number on the director's dashboard: its name, the figure in large type, the change against the comparison period
 * (green when it moves the right way), a status dot against the academy's targets and a sparkline of the last months.
 */
export function KpiTile({
  label,
  value,
  delta,
  trend,
  status,
  sparkline,
  hint,
}: {
  label: string;
  value: string;
  delta: string | null;
  trend: Trend;
  status: Status;
  sparkline?: ReactNode;
  hint?: string;
}) {
  const Icon = trend === "flat" ? Minus : delta?.startsWith("−") ? ArrowDownRight : ArrowUpRight;
  return (
    <span
      className={cn(
        "flex h-full flex-col justify-between gap-3 rounded-xl border border-line bg-surface px-5 pt-4 pb-4 text-left",
        "transition-colors group-hover:border-line-strong",
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-start gap-2">
          {status ? <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", STATUS_DOT[status].className)} title={STATUS_DOT[status].label} /> : null}
          <span className="text-[14px] leading-snug font-medium text-ink-muted">{label}</span>
        </span>
        {delta ? (
          <span
            className={cn(
              "tabular inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[12px] font-semibold",
              trend === "good" && "bg-positive-soft text-positive",
              trend === "bad" && "bg-negative-soft text-negative",
              (trend === "flat" || trend === "none") && "bg-sunken text-ink-muted",
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {delta}
          </span>
        ) : null}
      </span>
      <span className="tabular text-figure leading-none font-bold tracking-[-0.03em] whitespace-nowrap text-ink">{value}</span>
      <span className="flex min-h-8 items-end justify-between gap-3">
        <span className="text-[12px] text-ink-faint">{hint}</span>
        {sparkline}
      </span>
    </span>
  );
}
