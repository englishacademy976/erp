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

/** A share of something as a round picture. */
export function Pie({ share, className }: { share: number; className?: string }) {
  const part = Math.min(1, Math.max(0, share)) * 100;
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={cn("size-16 -rotate-90", className)}>
      <circle cx="16" cy="16" r="8" fill="none" strokeWidth="16" className="stroke-accent-mid" />
      {part > 0 ? (
        <circle cx="16" cy="16" r="8" fill="none" strokeWidth="16" pathLength="100" strokeDasharray={`${part} 100`} className="stroke-accent" />
      ) : null}
    </svg>
  );
}

/** How much of something is done, as a ring that fills when the page opens. What stands inside says it in words. */
export function Ring({
  share,
  width = 3.4,
  tone = "stroke-accent",
  className,
  children,
}: {
  share: number;
  width?: number;
  tone?: string;
  className?: string;
  children?: ReactNode;
}) {
  const part = Math.min(1, Math.max(0, share)) * 100;
  const circle = { cx: 18, cy: 18, r: 18 - width / 2, fill: "none", strokeWidth: width };
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)}>
      <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90">
        <circle {...circle} className="stroke-accent-mid" />
        {part > 0 ? <circle {...circle} pathLength="100" strokeDasharray={`${part} 100`} strokeLinecap="round" className={cn("animate-fill", tone)} /> : null}
      </svg>
      <span className="relative">{children}</span>
    </span>
  );
}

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
