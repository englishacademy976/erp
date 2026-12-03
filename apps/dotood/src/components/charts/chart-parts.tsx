"use client";

import { formatValue, formatXLong, type ValueFormat, type XFormat } from "./format";

export type Series = { key: string; label: string; color: string };

type TooltipRow = { dataKey?: unknown; value?: unknown };

/** Values lead, series names follow, keyed by a short line in the series colour. */
export function ChartTooltip({
  active,
  payload,
  label,
  series,
  format,
  xFormat,
}: {
  active?: boolean;
  payload?: readonly TooltipRow[];
  label?: unknown;
  series: Series[];
  format: ValueFormat;
  xFormat: XFormat;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-40 rounded-md border border-line bg-surface px-3 py-2 text-[13px] shadow-md">
      <p className="mb-1.5 text-xs text-ink-muted">{formatXLong(label, xFormat)}</p>
      <ul className="flex flex-col gap-1">
        {series.map((s) => {
          const row = payload.find((p) => p.dataKey === s.key);
          return (
            <li key={s.key} className="flex items-center gap-2">
              <span aria-hidden className="h-0.5 w-3 rounded-full" style={{ background: s.color }} />
              <span className="tabular font-semibold text-ink">{formatValue(row?.value, format)}</span>
              <span className="text-ink-muted">{s.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Legend for two or more series; mirrors the mark (rect for bars, line for lines). */
export function ChartLegend({ series, mark }: { series: Series[]; mark: "rect" | "line" }) {
  if (series.length < 2) return null;
  return (
    <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink-muted">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-2">
          <span aria-hidden className={mark === "rect" ? "size-2.5 rounded-[3px]" : "h-0.5 w-3.5 rounded-full"} style={{ background: s.color }} />
          {s.label}
        </li>
      ))}
    </ul>
  );
}
