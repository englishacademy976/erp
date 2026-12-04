import { addDays, endOfMonth, formatMonth, formatTime, isoWeekday, startOfMonth, ubDate, ubInstant, ubToday, weekdayShort } from "@eam/db";
import { buttonClasses, cn, focusRingInset, Panel } from "@eam/ui";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { withTeacherNames } from "@/lib/data/teachers";
import { must } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";

const SHOWN_PER_DAY = 3;

/**
 * The month as a wall calendar (the reference's second layout): each day lists its first lessons with the teacher's colour
 * and how many more there are. A day opens its dialog with the full list.
 */
export async function ScheduleMonth({ month, viewToggle }: { month: string; viewToggle: React.ReactNode }) {
  const user = await requireUser();
  const first = startOfMonth(month);
  const gridStart = addDays(first, 1 - isoWeekday(first));
  const weeks = Math.ceil((isoWeekday(first) - 1 + Number(endOfMonth(first).slice(8, 10))) / 7);
  const days = Array.from({ length: weeks * 7 }, (_, i) => addDays(gridStart, i));
  const today = ubToday();

  const supabase = await createClient();
  let query = supabase
    .from("class_sessions")
    .select("id, starts_at, status, teacher_id, groups(code), teachers(full_name, color)")
    .gte("starts_at", ubInstant(days[0]).toISOString())
    .lt("starts_at", ubInstant(addDays(days.at(-1) ?? first, 1)).toISOString())
    .neq("status", "cancelled")
    .order("starts_at")
    .limit(2000);
  if (user.role === "teacher" && user.teacherId) query = query.eq("teacher_id", user.teacherId);
  const sessions = await withTeacherNames(must(await query));

  const byDay = new Map<string, typeof sessions>();
  for (const s of sessions) {
    const day = ubDate(s.starts_at);
    byDay.set(day, [...(byDay.get(day) ?? []), s]);
  }
  const prev = startOfMonth(addDays(first, -1)).slice(0, 7);
  const next = startOfMonth(addDays(first, 40)).slice(0, 7);

  return (
    <Panel
      title={formatMonth(first, true)}
      description={`${sessions.length} хичээл. Өдөр дээр дарж бүх хичээлийг харна.`}
      actions={
        <>
          {viewToggle}
          <Link href={`/schedule?view=month&month=${prev}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            Өмнөх
          </Link>
          <Link href={`/schedule?view=month&month=${today.slice(0, 7)}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
            Энэ сар
          </Link>
          <Link href={`/schedule?view=month&month=${next}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            Дараах
          </Link>
        </>
      }
    >
      <div className="overflow-x-auto">
        <div className="min-w-[760px] overflow-hidden rounded-xl border border-line">
          <div className="grid grid-cols-7 border-b border-line bg-paper/70 text-[12px] text-ink-muted">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <span key={d} className="px-3 py-2">
                {weekdayShort[d]}
              </span>
            ))}
          </div>
          <ol className="grid grid-cols-7">
            {days.map((day, i) => {
              const items = byDay.get(day) ?? [];
              const inMonth = day.slice(0, 7) === first.slice(0, 7);
              return (
                <li key={day} className={cn("min-h-28 border-line", i % 7 !== 6 && "border-r", i < days.length - 7 && "border-b")}>
                  <Link href={`/schedule/day/${day}`} className={cn("flex h-full flex-col gap-1 p-2 transition-colors hover:bg-paper", focusRingInset)}>
                    <span
                      className={cn(
                        "tabular grid size-7 place-items-center rounded-full text-[13px]",
                        day === today ? "bg-accent font-medium text-white" : inMonth ? "text-ink" : "text-ink-faint",
                      )}
                    >
                      {Number(day.slice(8, 10))}
                    </span>
                    {items.slice(0, SHOWN_PER_DAY).map((s) => (
                      <span key={s.id} className="flex items-center gap-1.5 truncate text-[12px] text-ink">
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: s.teachers?.color ?? "#a1a1aa" }} />
                        <span className="tabular text-ink-muted">{formatTime(s.starts_at)}</span>
                        <span className="truncate">
                          {s.groups?.code}, {s.teachers?.full_name ?? "багшгүй"}
                        </span>
                      </span>
                    ))}
                    {items.length > SHOWN_PER_DAY ? <span className="text-[12px] font-medium text-accent">+{items.length - SHOWN_PER_DAY} хичээл</span> : null}
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </Panel>
  );
}
