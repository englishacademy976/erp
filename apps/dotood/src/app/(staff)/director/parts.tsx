import { Badge, cn, focusRing, type BadgeTone } from "@eam/ui";
import { Minus, Sprout, TrendingDown, TrendingUp, TriangleAlert, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Sparkline } from "@/components/kpi-tile";
import type { Verdict } from "@/lib/class-health";
import { PERIODS, type Period, type WatchedClass } from "@/lib/data/director";

// Pieces the director's pages share.

/** Which days the figures are for, and what they are compared with. */
export function PeriodTabs({ href, period }: { href: string; period: Period }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <nav aria-label="Хугацаа" className="flex flex-wrap gap-1 rounded-full bg-sunken p-1">
        {PERIODS.map((p) => (
          <Link
            key={p.key}
            href={`${href}?period=${p.key}`}
            aria-current={p.key === period.key ? "page" : undefined}
            className={cn(
              "rounded-full px-4 py-1.5 text-[14px] text-ink-muted hover:text-ink",
              focusRing,
              p.key === period.key && "bg-surface font-semibold text-ink shadow-sm",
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
  );
}

export const VERDICT_LOOK: Record<Verdict, { label: string; tone: BadgeTone; icon: LucideIcon; line: string }> = {
  down: { label: "Уналттай", tone: "red", icon: TrendingDown, line: "text-negative" },
  watch: { label: "Анхаарах", tone: "amber", icon: TriangleAlert, line: "text-warning" },
  steady: { label: "Тогтвортой", tone: "neutral", icon: Minus, line: "text-ink-muted" },
  up: { label: "Өсөлттэй", tone: "green", icon: TrendingUp, line: "text-positive" },
  new: { label: "Шинэ анги", tone: "neutral", icon: Sprout, line: "text-ink-muted" },
};

export function VerdictBadge({ verdict }: { verdict: Verdict }) {
  const { label, tone, icon: Icon } = VERDICT_LOOK[verdict];
  return (
    <Badge tone={tone}>
      <Icon className="size-3.5" aria-hidden />
      {label}
    </Badge>
  );
}

/** A class by its code, in the colour of how it is doing. */
export function ClassChip({ item }: { item: WatchedClass }) {
  const { label, tone, icon: Icon } = VERDICT_LOOK[item.verdict];
  return (
    <Link href={`/groups/${item.group_id}`} title={[label, ...item.reasons].join(". ")} className={cn("rounded-full", focusRing)}>
      <Badge tone={tone} className="hover:underline">
        <Icon className="size-3.5" aria-hidden />
        {item.code}
        <span className="sr-only">, {label}</span>
      </Badge>
    </Link>
  );
}

export function TeacherName({ name, color, className }: { name: string | null; color: string | null; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: color ?? "var(--color-line-strong)" }} />
      {name ?? "Багшгүй"}
    </span>
  );
}

/** Attendance of the last eight weeks as a line. */
export function AttendanceLine({ item }: { item: WatchedClass }) {
  return <Sparkline values={item.weeks} className={VERDICT_LOOK[item.verdict].line} />;
}

/** Classes one under another: whose they are, how they are doing and why. */
export function ClassList({ classes, teacher = true }: { classes: WatchedClass[]; teacher?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {classes.map((c) => (
        <li key={c.group_id}>
          <Link
            href={`/groups/${c.group_id}`}
            className={cn(
              "grid items-center gap-x-6 gap-y-2 px-6 py-4 transition-colors hover:bg-paper",
              "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:grid-cols-[9.5rem_minmax(0,1fr)_auto]",
            )}
          >
            <span>
              <span className="block text-[15px] font-semibold text-ink">{c.code}</span>
              <span className="block truncate text-[13px] text-ink-muted">{teacher ? <TeacherName name={c.teacher} color={c.color} /> : c.stage}</span>
            </span>
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[14px] text-ink">
              <VerdictBadge verdict={c.verdict} />
              {c.reasons.join(". ") || `Ирц ${c.attendance_now === null ? "бүртгээгүй" : `${Math.round(c.attendance_now)}%`}`}
            </span>
            <AttendanceLine item={c} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
