import { formatDate, formatNumber, ubParts, ubToday, weekdayLabels } from "@eam/db";
import { linkClasses, Panel } from "@eam/ui";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { DayTimeline } from "@/components/day-timeline";
import { MonthCalendar } from "@/components/month-calendar";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { TaskList } from "@/components/task-list";
import { requireUser } from "@/lib/auth";
import { getCalendarMarks, getDaySessions, getMyTasks } from "@/lib/data/dashboard";
import { param, type SearchParams } from "@/lib/data/util";

// Pieces every role home shares (app/(staff)/<role>/dashboard.tsx): the header with a greeting, the notice after a
// refused page, the month calendar with the to-do list, and today's lessons. Each streams in its own boundary.

export const hours = (n: number | null | undefined) => `${formatNumber(n ?? 0, 1).replace(/\.0$/, "")} цаг`;

/** A role home's header bar: its title, today's date and a greeting. */
export function HomeHeader({ title }: { title: string }) {
  return (
    <PageHeader
      title={title}
      description={
        <Suspense fallback=" ">
          <Greeting />
        </Suspense>
      }
    />
  );
}

async function Greeting() {
  const user = await requireUser();
  const now = new Date();
  return (
    <>
      {formatDate(now)}, {weekdayLabels[ubParts(now).weekday]} гараг. Сайн байна уу, {user.fullName}.
    </>
  );
}

/** Shown when requireRole sent someone back to their own home from a page of another role. */
export async function DeniedNotice({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  if (params.denied !== "1") return null;
  return (
    <p role="status" className="mb-6 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[14px] text-warning">
      Тэр хэсэг таны эрхэд хамаарахгүй тул өөрийн самбар руу буцаалаа.
    </p>
  );
}

/** The month calendar (dots on days with something on; each day opens a dialog) and the personal to-do list. */
export async function CalendarCard({ searchParams, home }: { searchParams: Promise<SearchParams>; home: string }) {
  const [user, params] = await Promise.all([requireUser(), searchParams]);
  const today = ubToday();
  const cal = param(params, "cal");
  const month = cal && /^\d{4}-\d{2}$/.test(cal) ? `${cal}-01` : `${today.slice(0, 7)}-01`;
  const [marked, tasks] = await Promise.all([getCalendarMarks(month, user), getMyTasks(user.id)]);
  // A teacher's home keeps the class they chose in the address too.
  const chosen = param(params, "class");
  const monthHref = (m: string) => `${home}?${new URLSearchParams(chosen ? { class: chosen, cal: m } : { cal: m })}`;

  return (
    <section className="rounded-xl border border-line bg-surface px-6 pt-5 pb-6 shadow-(--shadow-card) xl:self-start">
      <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.01em]">Хуанли</h2>
      <MonthCalendar month={month} today={today} marked={marked} monthHref={monthHref} />
      <div className="mt-7 mb-4 flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">Хийх ажлууд</h2>
        <Link href="/tasks/new" className={linkClasses}>
          Нэмэх
        </Link>
      </div>
      <TaskList tasks={tasks} showDue today={today} empty="Хийх ажил алга. “Нэмэх” дээр дарж сануулга үүсгээрэй." />
    </section>
  );
}

/** Today's lessons on a timeline. `mine`: only the signed-in teacher's lessons, hidden when there are none. */
export async function TodayCard({ mine = false }: { mine?: boolean }) {
  const user = await requireUser();
  const teacherId = mine ? (user.teacherId ?? undefined) : undefined;
  if (mine && !teacherId) return null;
  const day = await getDaySessions(undefined, teacherId);
  const now = new Date();
  if (mine && !day.sessions.length) return null;
  return (
    <Panel
      title={mine ? "Өнөөдрийн миний хичээлүүд" : "Өнөөдрийн хичээлүүд"}
      description={`${day.sessions.length} хичээл. Өнгө нь багшийг заана; хичээл дээр дарж дэлгэрэнгүйг харна.`}
      actions={
        <Link href="/schedule" className={linkClasses}>
          7 хоногийн хуваарь
        </Link>
      }
    >
      <DayTimeline sessions={day.sessions} now={now} />
    </Panel>
  );
}

export function TilesSkeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <BodySkeleton key={i} height={164} />
      ))}
    </div>
  );
}

/** The two-column layout of a role home: tiles and a table on the left, the calendar card on the right. */
export function HomeGrid({ main, side }: { main: ReactNode; side: ReactNode }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
      <div className="flex min-w-0 flex-col gap-6">{main}</div>
      {side}
    </div>
  );
}
