import { addDays, endOfMonth, formatMonth, isoWeekday, startOfMonth, weekdayShort } from "@eam/db";
import { cn } from "@eam/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

/**
 * A month grid like the reference calendar: today in a green circle, a green dot under days that have something on
 * (tasks due, classes starting, admissions calls). Each day opens its own dialog. Months change through `?cal=YYYY-MM`.
 */
export function MonthCalendar({
  month,
  today,
  marked,
  monthHref,
}: {
  month: string;
  today: string;
  marked: Set<string>;
  monthHref: (month: string) => string;
}) {
  const first = startOfMonth(month);
  const gridStart = addDays(first, 1 - isoWeekday(first));
  const weeks = Math.ceil((isoWeekday(first) - 1 + Number(endOfMonth(first).slice(8, 10))) / 7);
  const visible = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const prev = startOfMonth(addDays(first, -1));
  const next = startOfMonth(addDays(first, 40));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[13px] font-medium tracking-[0.02em] text-ink uppercase teacher:text-[15px] teacher:tracking-normal teacher:normal-case">
          {formatMonth(first, true)}
        </p>
        <div className="flex items-center gap-1">
          <Link
            href={monthHref(prev.slice(0, 7))}
            scroll={false}
            className="grid size-8 place-items-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink"
          >
            <ChevronLeft className="size-4" aria-hidden />
            <span className="sr-only">Өмнөх сар</span>
          </Link>
          <Link
            href={monthHref(next.slice(0, 7))}
            scroll={false}
            className="grid size-8 place-items-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink"
          >
            <ChevronRight className="size-4" aria-hidden />
            <span className="sr-only">Дараах сар</span>
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-7 text-center text-[12px] text-ink-faint">
        {[1, 2, 3, 4, 5, 6, 7].map((d) => (
          <span key={d} className="pb-2">
            {weekdayShort[d]}
          </span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-y-1 text-center">
        {visible.map((day) => {
          const inMonth = day.slice(0, 7) === first.slice(0, 7);
          const isToday = day === today;
          const hasItems = marked.has(day);
          return (
            <li key={day} className="grid place-items-center">
              <Link
                href={`/schedule/day/${day}`}
                aria-label={`${Number(day.slice(5, 7))}-р сарын ${Number(day.slice(8, 10))}${hasItems ? ", үйл явдалтай" : ""}`}
                className={cn(
                  "relative grid size-11 place-items-center rounded-full text-[15px] transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                  isToday ? "bg-accent font-medium text-white hover:bg-accent-strong" : "hover:bg-sunken",
                  !isToday && (inMonth ? "text-ink" : "text-ink-faint"),
                )}
              >
                <span className="tabular">{Number(day.slice(8, 10))}</span>
                {hasItems ? <span aria-hidden className={cn("absolute bottom-1.5 size-1 rounded-full", isToday ? "bg-white" : "bg-accent")} /> : null}
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
