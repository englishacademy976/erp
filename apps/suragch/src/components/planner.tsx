"use client";

import { addDays, formatDayMonth, weekdayLabels, weekdayShort } from "@eam/db";
import { cn, focusRing } from "@eam/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { HomeworkIcon, LessonIcon } from "./icons";

/** A lesson, or a homework on the day it is due. */
export type PlanItem = {
  id: string;
  kind: "lesson" | "homework";
  date: string;
  title: string;
  note: string;
  href: string;
  /** Over, or cancelled: in the calendar, but not among what comes next. */
  behind: boolean;
};

const KINDS = {
  lesson: { label: "Хичээл", icon: LessonIcon, card: "bg-accent-soft", tile: "bg-accent-mid text-accent-ink", dot: "bg-accent" },
  homework: { label: "Даалгавар", icon: HomeworkIcon, card: "bg-sunken", tile: "bg-surface text-ink", dot: "bg-ink" },
} as const;

const firstOf = (month: string) => `${month}-01`;
/** 1 is Monday. */
const weekdayOf = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

function dayName(date: string, today: string) {
  if (date === today) return "Өнөөдөр";
  if (date === addDays(today, 1)) return "Маргааш";
  return `${weekdayLabels[weekdayOf(date)]}, ${formatDayMonth(date)}`;
}

/** This month and the next with the days that have something on them, and under it what comes next or what the picked day holds. */
export function Planner({ today, items }: { today: string; items: PlanItem[] }) {
  const thisMonth = today.slice(0, 7);
  const nextMonth = addDays(firstOf(thisMonth), 32).slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = picked ? items.filter((i) => i.date === picked) : items.filter((i) => !i.behind).slice(0, 4);
  const dates = [...new Set(shown.map((i) => i.date))];

  const start = addDays(firstOf(month), 1 - weekdayOf(firstOf(month)));
  const weeks = weekdayOf(firstOf(month)) - 1 + Number(addDays(firstOf(addDays(firstOf(month), 32).slice(0, 7)), -1).slice(8)) > 35 ? 6 : 5;
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i));

  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-1">
      <section className="self-start rounded-[28px] bg-card px-4 py-5 sm:px-5">
        <div className="flex items-center justify-between pl-2">
          <h3 className="text-[16px] font-semibold">
            {month.slice(0, 4)} оны {Number(month.slice(5))}-р сар
          </h3>
          <div className="flex">
            <Turn label="Өмнөх сар" disabled={month === thisMonth} onClick={() => setMonth(thisMonth)} icon={ChevronLeft} />
            <Turn label="Дараах сар" disabled={month === nextMonth} onClick={() => setMonth(nextMonth)} icon={ChevronRight} />
          </div>
        </div>
        <div className="mt-3 grid grid-cols-7 justify-items-center text-[14px]">
          {Object.values(weekdayShort).map((name) => (
            <span key={name} className="py-2 text-[12px] font-semibold text-ink">
              {name}
            </span>
          ))}
          {days.map((date) => {
            const kinds = (["lesson", "homework"] as const).filter((kind) => items.some((i) => i.kind === kind && i.date === date));
            const outside = date.slice(0, 7) !== month;
            const className = cn(
              "relative grid size-10 place-items-center rounded-[14px] transition-colors",
              date === today ? "bg-accent font-semibold text-white" : outside || date < today ? "text-ink-faint" : "font-medium text-ink",
              picked === date && date !== today && "bg-accent-mid text-ink",
            );
            const face = (
              <>
                {Number(date.slice(8))}
                <span aria-hidden className="absolute bottom-1 flex gap-0.5">
                  {kinds.map((kind) => (
                    <span key={kind} className={cn("size-1.5 rounded-full", date === today ? "bg-white" : KINDS[kind].dot)} />
                  ))}
                </span>
              </>
            );
            return kinds.length && !outside ? (
              <button
                key={date}
                type="button"
                aria-pressed={picked === date}
                aria-label={`${formatDayMonth(date)}: ${kinds.map((k) => KINDS[k].label).join(", ")}`}
                onClick={() => setPicked(picked === date ? null : date)}
                className={cn(className, "cursor-pointer", date !== today && "hover:bg-accent-mid", focusRing)}
              >
                {face}
              </button>
            ) : (
              <span key={date} className={className}>
                {outside ? Number(date.slice(8)) : face}
              </span>
            );
          })}
        </div>
        <ul className="mt-3 flex gap-5 pl-2 text-[13px] text-ink-muted">
          {Object.values(KINDS).map((kind) => (
            <li key={kind.label} className="flex items-center gap-2">
              <span aria-hidden className={cn("size-2 rounded-full", kind.dot)} />
              {kind.label}
            </li>
          ))}
        </ul>
      </section>

      <section className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="text-[17px] font-semibold">{picked ? dayName(picked, today) : "Удахгүй"}</h3>
          {picked ? (
            <button
              type="button"
              onClick={() => setPicked(null)}
              className={cn("shrink-0 cursor-pointer rounded-full text-[14px] font-medium text-ink-muted hover:text-ink", focusRing)}
            >
              Буцах
            </button>
          ) : null}
        </div>
        {dates.length ? (
          <ol className="flex flex-col gap-4">
            {dates.map((date) => (
              <li key={date}>
                {picked ? null : (
                  <p className="mb-2 flex items-center gap-3 text-[13px] text-ink-muted">
                    {dayName(date, today)}
                    <span aria-hidden className="flex-1 border-t border-dashed border-line-strong" />
                  </p>
                )}
                <ul className="flex flex-col gap-2">
                  {shown
                    .filter((i) => i.date === date)
                    .map((i) => {
                      const { icon: Icon, card, tile } = KINDS[i.kind];
                      return (
                        <li key={i.id}>
                          <Link href={i.href} className={cn("flex items-center gap-3.5 rounded-[22px] p-3.5", card, focusRing)}>
                            <span className={cn("grid size-11 shrink-0 place-items-center rounded-[16px]", tile)}>
                              <Icon className="size-[22px]" />
                            </span>
                            <span className="min-w-0">
                              <span className="line-clamp-2 text-[15px] leading-snug font-semibold text-ink">{i.title}</span>
                              <span className="mt-0.5 block truncate text-[13px] text-ink-muted">{i.note}</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                </ul>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-[22px] bg-card p-5 text-[14px] leading-relaxed text-ink-muted">Энэ сар, дараа сард товлосон хичээл алга.</p>
        )}
      </section>
    </div>
  );
}

function Turn({ label, disabled, onClick, icon: Icon }: { label: string; disabled: boolean; onClick: () => void; icon: typeof ChevronLeft }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "grid size-9 cursor-pointer place-items-center rounded-full text-ink hover:bg-accent-mid disabled:pointer-events-none disabled:opacity-30",
        focusRing,
      )}
    >
      <Icon className="size-4" aria-hidden />
    </button>
  );
}
