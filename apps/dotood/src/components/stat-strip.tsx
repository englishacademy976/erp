import { cn } from "@eam/ui";
import type { ReactNode } from "react";

export type Stat = { label: string; value: ReactNode; note?: ReactNode; tone?: "positive" | "negative" | "neutral" };

/** One bordered strip of figures, divided into cells — a ledger line rather than a row of cards. */
export function StatStrip({ stats, className }: { stats: Stat[]; className?: string }) {
  return (
    <dl
      className={cn(
        "grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface shadow-(--shadow-card) sm:grid-cols-3 xl:grid-cols-6",
        className,
      )}
    >
      {stats.map((s) => (
        <div key={s.label} className="-mb-px -ml-px border-b border-l border-line px-6 py-5">
          <dt className="text-[13px] text-ink-muted">{s.label}</dt>
          <dd className="tabular mt-1.5 text-[24px] leading-8 font-bold tracking-[-0.02em] text-ink">{s.value}</dd>
          {s.note ? (
            <dd className={cn("mt-0.5 text-xs", s.tone === "positive" ? "text-positive" : s.tone === "negative" ? "text-negative" : "text-ink-muted")}>
              {s.note}
            </dd>
          ) : null}
        </div>
      ))}
    </dl>
  );
}
