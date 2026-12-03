import { cn } from "@eam/ui";
import { CalendarCheck, Flame, Medal, Pencil, Sparkles, Sprout, Star, Trophy, UserCheck, type LucideIcon } from "lucide-react";

/** Preset avatars (no photo uploads, for children's privacy). Keep in step with student_profiles.avatar's check. */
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
    <span role="img" aria-label={a.label} className={cn("grid shrink-0 place-items-center rounded-full bg-accent-soft", className ?? "size-12 text-2xl")}>
      {a.emoji}
    </span>
  );
}

const BADGE_ICONS: Record<string, LucideIcon> = {
  sprout: Sprout,
  "calendar-check": CalendarCheck,
  flame: Flame,
  pencil: Pencil,
  trophy: Trophy,
  star: Star,
  stars: Sparkles,
  "user-check": UserCheck,
};

export function BadgeIcon({ icon, earned }: { icon: string; earned: boolean }) {
  const Icon = BADGE_ICONS[icon] ?? Medal;
  return (
    <span className={cn("grid size-14 place-items-center rounded-2xl", earned ? "bg-accent text-white" : "bg-sunken text-ink-faint")}>
      <Icon className="size-7" aria-hidden />
    </span>
  );
}

/** XP progress to the next level. */
export function LevelBar({ xp, levelMin, nextMin }: { xp: number; levelMin: number; nextMin: number | null }) {
  const pct = nextMin ? Math.min(100, Math.max(0, ((xp - levelMin) / (nextMin - levelMin)) * 100)) : 100;
  return (
    <div>
      <div
        className="h-3 overflow-hidden rounded-full bg-white/30"
        role="progressbar"
        aria-valuemin={levelMin}
        aria-valuemax={nextMin ?? xp}
        aria-valuenow={xp}
      >
        <div className="h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
      </div>
      <p className="tabular mt-1.5 text-[13px] text-white/85">{nextMin ? `Дараагийн түвшин хүртэл ${nextMin - xp} XP` : "Хамгийн дээд түвшин!"}</p>
    </div>
  );
}
