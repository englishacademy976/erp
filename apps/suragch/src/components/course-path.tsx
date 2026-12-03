import { formatDayMonth } from "@eam/db";
import { cn } from "@eam/ui";
import { courseProgress } from "@/lib/learning";

/**
 * The course as a row of months (six for the IELTS plan): finished months are filled, the current one fills as the days
 * pass, and the end date is where the target band is due.
 */
export function CoursePath({ course, now }: { course: { start_date: string; end_date: string }; now: number }) {
  const p = courseProgress(course, now);
  const perMonth = p.total / p.months;
  return (
    <div className="@container">
      <ol className="flex gap-1.5" aria-label={`${p.months} сарын ${p.month}-р сар`}>
        {Array.from({ length: p.months }, (_, i) => {
          const fill = Math.min(1, Math.max(0, (p.elapsed - i * perMonth) / perMonth));
          const current = i + 1 === p.month && p.started && p.share < 1;
          return (
            <li key={i} className="min-w-0 flex-1">
              <div className={cn("h-2.5 overflow-hidden rounded-full bg-sunken", current && "ring-2 ring-accent/25")}>
                <div className="h-full rounded-full bg-accent" style={{ width: `${fill * 100}%` }} />
              </div>
              <span className={cn("tabular mt-1.5 block text-[12px]", current ? "font-semibold text-accent-strong" : "text-ink-muted")}>
                {i + 1}
                {/* Six months side by side on a phone leave room for the number only. */}
                <span className={cn(p.months > 4 && "hidden @md:inline")}>-р сар</span>
              </span>
            </li>
          );
        })}
      </ol>
      <p className="tabular mt-3 flex justify-between gap-3 text-[13px] text-ink-muted">
        <span>Эхэлсэн: {formatDayMonth(course.start_date)}</span>
        <span>{p.share >= 1 ? "Дууссан" : `Дуусах: ${formatDayMonth(course.end_date)}`}</span>
      </p>
    </div>
  );
}
