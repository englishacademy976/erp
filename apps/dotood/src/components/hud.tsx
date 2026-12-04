import { cn, focusRing } from "@eam/ui";
import Link from "next/link";
import type { ReactNode } from "react";

// Pieces of the engineer's console: panels with two cut corners, readings and gauges.

const CUT = "polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)";

/** A panel whose frame follows its cut corners: the outer shape is the line, the inner one covers all but a pixel of it. */
export function HudPanel({ title, href, className, children }: { title: string; href?: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn("bg-line-strong p-px", className)} style={{ clipPath: CUT }}>
      <div className="h-full bg-surface px-5 pt-4 pb-5" style={{ clipPath: CUT }}>
        <header className="mb-4 flex items-baseline justify-between gap-3 border-b border-line pb-3">
          <h2 className="truncate text-[13px] font-bold tracking-[0.12em] text-accent-strong uppercase">{title}</h2>
          {href ? (
            <Link href={href} className={cn("shrink-0 rounded-sm text-[12px] text-ink-muted hover:text-accent", focusRing)}>
              Нээх
            </Link>
          ) : null}
        </header>
        {children}
      </div>
    </section>
  );
}

/** A lamp: glowing while all is well, amber or red when it is not. */
export function Lamp({ tone = "good" }: { tone?: "good" | "warn" | "bad" | "off" }) {
  const color = { good: "text-positive", warn: "text-warning", bad: "text-negative", off: "text-ink-faint" }[tone];
  return <span aria-hidden className={cn("size-2 shrink-0 rounded-full bg-current", color, tone !== "off" && "shadow-[0_0_8px_currentColor]")} />;
}

/** One reading: what it is, its value, and a bar that fills with it. */
export function Reading({ label, value, share, good, className }: { label: string; value: string; share: number; good: boolean; className?: string }) {
  const tone = good ? "text-positive" : "text-warning";
  return (
    <div className={cn("flex items-center gap-3 border-b border-line py-2.5", className)}>
      <span className="min-w-0 flex-1 truncate text-[12px] text-ink-muted">{label}</span>
      <span className={cn("tabular text-[17px] font-bold", tone)}>{value}</span>
      <span aria-hidden className={cn("h-[3px] w-10 bg-line", tone)}>
        <span className="block h-full bg-current shadow-[0_0_8px_currentColor]" style={{ width: `${Math.min(1, Math.max(0, share)) * 100}%` }} />
      </span>
    </div>
  );
}

const ROUND = 2 * Math.PI * 42;

/** A share of a whole as a ring, with the figure inside. */
export function Gauge({ label, detail, share, className }: { label: string; detail: string; share: number; className?: string }) {
  const part = Math.min(1, Math.max(0, share));
  return (
    <div className="flex min-w-0 flex-col items-center text-center">
      <div className="relative size-24">
        <svg aria-hidden viewBox="0 0 100 100" fill="none" className="size-full -rotate-90">
          <circle cx="50" cy="50" r="42" strokeWidth="6" className="stroke-line" />
          <circle cx="50" cy="50" r="42" strokeWidth="6" strokeLinecap="round" strokeDasharray={`${part * ROUND} ${ROUND}`} className={className} />
        </svg>
        <span className="tabular absolute inset-0 grid place-items-center text-[18px] font-bold text-ink">{Math.round(part * 100)}%</span>
      </div>
      <span className="mt-2 text-[12px] font-bold text-ink">{label}</span>
      <span className="text-[11px] text-ink-muted">{detail}</span>
    </div>
  );
}

/** A bar a day. A day before anything was recorded is a faint mark, not a zero; each names itself under the pointer. */
export function DayBars({ days }: { days: { day: string; value: number | null; text: string }[] }) {
  const top = Math.max(1, ...days.map((d) => d.value ?? 0));
  return (
    <ol className="flex h-14 items-end gap-[3px]">
      {days.map((d) => (
        <li key={d.day} title={d.text} className="flex h-full min-w-0 flex-1 items-end">
          <span className="sr-only">{d.text}</span>
          <span
            aria-hidden
            className={cn(
              "w-full",
              d.value === null ? "h-[3px] bg-line" : d.value ? "bg-negative shadow-[0_0_8px_var(--color-negative)]" : "h-[3px] bg-accent",
            )}
            style={d.value ? { height: `${Math.max(14, (d.value / top) * 100)}%` } : undefined}
          />
        </li>
      ))}
    </ol>
  );
}

/** A value over time as a line, with every reading named under the pointer. One reading is a dot: there is no line to draw yet. */
export function TrendLine({ label, value, points }: { label: string; value: string; points: { value: number; text: string }[] }) {
  const top = Math.max(1, ...points.map((p) => p.value)) * 1.15;
  const x = (i: number) => (points.length > 1 ? (i / (points.length - 1)) * 100 : 100);
  const y = (v: number) => 38 - (v / top) * 34;
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  return (
    <figure>
      <figcaption className="flex items-baseline justify-between gap-3">
        <span className="text-[13px] text-ink-muted">{label}</span>
        <span className="tabular text-[18px] font-bold text-ink">{value}</span>
      </figcaption>
      <div className="relative mt-2 h-20">
        <svg aria-hidden viewBox="0 0 100 40" preserveAspectRatio="none" className="size-full overflow-visible">
          <path d="M0 38H100" className="stroke-line" vectorEffect="non-scaling-stroke" />
          {points.length > 1 ? (
            <>
              <polygon points={`0,38 ${line} 100,38`} className="fill-accent/15" />
              <polyline points={line} fill="none" strokeWidth="2" vectorEffect="non-scaling-stroke" className="stroke-accent" />
            </>
          ) : null}
        </svg>
        <ol className="absolute inset-0 flex">
          {points.map((p, i) => (
            <li key={p.text} title={p.text} className="group relative h-full flex-1">
              <span className="sr-only">{p.text}</span>
              <span
                aria-hidden
                className={cn(
                  "absolute size-2 translate-x-1/2 translate-y-1/2 rounded-full bg-accent-strong shadow-[0_0_8px_var(--color-accent)]",
                  i < points.length - 1 && "opacity-0 group-hover:opacity-100",
                )}
                style={{ right: `${(1 - (points.length > 1 ? i / (points.length - 1) : 1)) * 100}%`, bottom: `${((40 - y(p.value)) / 40) * 100}%` }}
              />
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
