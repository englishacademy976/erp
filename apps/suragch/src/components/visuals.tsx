import { cn } from "@eam/ui";
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardCheck,
  Flame,
  Library,
  Medal,
  Pencil,
  Sparkles,
  Sprout,
  Star,
  Trophy,
  UserCheck,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { percent, type Tone } from "@/lib/learning";

/** Preset avatars (no photo uploads, for privacy). Keep in step with student_profiles.avatar's check. */
export const AVATARS: Record<string, { emoji: string; label: string }> = {
  owl: { emoji: "🦉", label: "Шар шувуу" },
  fox: { emoji: "🦊", label: "Үнэг" },
  panda: { emoji: "🐼", label: "Панда" },
  tiger: { emoji: "🐯", label: "Бар" },
  whale: { emoji: "🐳", label: "Халим" },
  eagle: { emoji: "🦅", label: "Бүргэд" },
  koala: { emoji: "🐨", label: "Коала" },
  penguin: { emoji: "🐧", label: "Оцон шувуу" },
  lion: { emoji: "🦁", label: "Арслан" },
  rabbit: { emoji: "🐰", label: "Туулай" },
};

export function Avatar({ avatar, className }: { avatar: string | null | undefined; className?: string }) {
  const a = AVATARS[avatar ?? "owl"] ?? AVATARS.owl!;
  return (
    <span role="img" aria-label={a.label} className={cn("grid shrink-0 place-items-center rounded-full bg-accent-mid", className ?? "size-12 text-2xl")}>
      {a.emoji}
    </span>
  );
}

/** What a tone looks like as ink (a ring takes its colour from it) and as a filled bar. */
const INK: Record<Tone, string> = { red: "text-chart-red", yellow: "text-chart-yellow", blue: "text-chart-blue", green: "text-chart-green" };
export const FILL: Record<Tone, string> = { red: "bg-chart-red", yellow: "bg-chart-yellow", blue: "bg-chart-blue", green: "bg-chart-green" };
/** The unfilled part of a bar. */
export const TRACK: Record<Tone, string> = {
  red: "bg-chart-red/20",
  yellow: "bg-chart-yellow/20",
  blue: "bg-chart-blue/20",
  green: "bg-chart-green/20",
};

const arc = (width: number) => ({ cx: 18, cy: 18, r: 18 - width / 2, fill: "none", strokeWidth: width, pathLength: 100, stroke: "currentColor" });

/** How much of something is done: a ring in its colour that fills when the page opens, with the percentage inside. `null`: nothing to show yet. */
export function Ring({ share, tone = "green", width = 4, className }: { share: number | null; tone?: Tone; width?: number; className?: string }) {
  const part = Math.min(1, Math.max(0, share ?? 0)) * 100;
  return (
    <span className={cn("relative grid shrink-0 place-items-center", INK[tone], className)}>
      <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90">
        <circle {...arc(width)} strokeOpacity="0.2" />
        {part > 0 ? <circle {...arc(width)} strokeDasharray={`${part} 100`} strokeLinecap="round" className="animate-fill" /> : null}
      </svg>
      <span className="relative font-semibold tracking-[-0.02em] text-ink">{share === null ? "—" : percent(share)}</span>
    </span>
  );
}

/** A whole made of parts, each in its colour, as long as it is and filled as far as it is done. What stands inside sums it up. */
export function PartsRing({ parts, width = 3, className, children }: { parts: PartOfWhole[]; width?: number; className?: string; children: ReactNode }) {
  const inset = width * 0.48 + 0.6; // the rounded ends and half the gap between two parts
  const all = Math.max(
    1,
    parts.reduce((sum, p) => sum + p.size, 0),
  );
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)}>
      <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90">
        {parts.map((p, i) => {
          const start = (parts.slice(0, i).reduce((sum, q) => sum + q.size, 0) / all) * 100 + inset;
          const length = Math.max(0.01, (p.size / all) * 100 - 2 * inset);
          const line = { ...arc(width), strokeLinecap: "round" as const, strokeDashoffset: -start };
          return (
            <g key={p.name} className={INK[p.tone]}>
              <title>{`${p.name}: ${percent(p.size ? p.done / p.size : 0)}`}</title>
              <circle {...line} strokeOpacity="0.2" strokeDasharray={`${length} 100`} />
              {p.done > 0 ? <circle {...line} strokeDasharray={`${Math.max(0.01, (length * p.done) / p.size)} 100`} className="animate-fill" /> : null}
            </g>
          );
        })}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

export type PartOfWhole = { name: string; tone: Tone; size: number; done: number };

const BADGE_ICONS: Record<string, LucideIcon> = {
  sprout: Sprout,
  "calendar-check": CalendarCheck,
  "calendar-days": CalendarDays,
  flame: Flame,
  pencil: Pencil,
  trophy: Trophy,
  star: Star,
  stars: Sparkles,
  "user-check": UserCheck,
  "book-open": BookOpen,
  library: Library,
  "clipboard-check": ClipboardCheck,
};

export function BadgeIcon({ icon, earned, className }: { icon: string; earned: boolean; className?: string }) {
  const Icon = BADGE_ICONS[icon] ?? Medal;
  return (
    <span className={cn("grid size-16 place-items-center rounded-[22px]", earned ? "bg-accent-mid text-accent-ink" : "bg-sunken text-ink-faint", className)}>
      <Icon className="size-7" aria-hidden />
    </span>
  );
}

/** The small round-ended figures at the top of a page. */
export const pill = "inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[15px] font-semibold";

/** Days in a row of finished daily words. Warm while the streak is alive, quiet at zero. */
export function StreakChip({ days, className }: { days: number; className?: string }) {
  const alive = days > 0;
  return (
    <span className={cn(pill, alive ? "bg-warning-soft text-warning" : "bg-sunken text-ink-muted", className)} title="Өдрийн үгээ дараалан цээжилсэн өдөр">
      <Flame className={cn("size-[18px]", alive && "fill-current")} aria-hidden />
      {days}
      <span className="sr-only"> өдөр дараалан</span>
    </span>
  );
}

/** XP progress to the next level. */
export function LevelBar({ xp, levelMin, nextMin }: { xp: number; levelMin: number; nextMin: number | null }) {
  const pct = nextMin ? Math.min(100, Math.max(0, ((xp - levelMin) / (nextMin - levelMin)) * 100)) : 100;
  return (
    <div>
      <div
        className="h-2 overflow-hidden rounded-full bg-accent-mid"
        role="progressbar"
        aria-valuemin={levelMin}
        aria-valuemax={nextMin ?? xp}
        aria-valuenow={xp}
      >
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-[13px] text-ink-muted">{nextMin ? `Дараагийн түвшин хүртэл ${nextMin - xp} XP` : "Хамгийн дээд түвшин"}</p>
    </div>
  );
}

/** A thin progress bar with an accessible value. */
export function Meter({ value, max, label, className }: { value: number; max: number; label: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div
      className={cn("h-2 overflow-hidden rounded-full bg-accent-mid", className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}
