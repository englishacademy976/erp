import { addDays, formatDayMonth, formatTime, isoWeekday, startOfWeek, ubDate, ubInstant, ubParts, ubToday, weekdayLabels } from "@eam/db";
import { buttonClasses, cn, Panel, Select, Skeleton } from "@eam/ui";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { ScheduleMonth } from "@/components/schedule-month";
import { hasRole, requireUser, TEACHING } from "@/lib/auth";
import { getTeacherNames, withTeacherNames } from "@/lib/data/teachers";
import { param, type SearchParams } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";

export const metadata: Metadata = { title: "Хуваарь" };

const DAY_START = 8 * 60;
const DAY_END = 21 * 60 + 30;
const SLOT_PX = 0.9; // pixels per minute
const HOURS = Array.from({ length: 14 }, (_, i) => 8 + i);

export default function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  return (
    <>
      <PageHeader
        title="Хуваарь"
        description="Хичээл, анги, багшийн нэр. Хичээл дээр дарж дэлгэрэнгүйг нээнэ."
        actions={
          <Suspense fallback={null}>
            <OpenClass />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-[760px] rounded-xl" />}>
        <Schedule searchParams={searchParams} />
      </Suspense>
    </>
  );
}

/** Teachers enter their own timetable by opening their classes; the office opens any. */
async function OpenClass() {
  const user = await requireUser();
  if (!hasRole(user.role, TEACHING)) return null;
  return (
    <Link href="/groups/new" className={buttonClasses()}>
      {user.role === "teacher" ? "Хуваарь оруулах" : "Анги нээх"}
    </Link>
  );
}

/** Switches between the week grid (by hour) and the month calendar (by day). */
function ViewToggle({ view }: { view: "week" | "month" }) {
  const item = (key: "week" | "month", label: string) => (
    <Link
      href={key === "month" ? "/schedule?view=month" : "/schedule"}
      aria-current={view === key ? "page" : undefined}
      className={cn("rounded-full px-3 py-1 text-[13px] text-ink-muted hover:text-ink", view === key && "bg-surface font-medium text-ink shadow-sm")}
    >
      {label}
    </Link>
  );
  return (
    <div className="flex rounded-full bg-sunken p-1">
      {item("week", "7 хоног")}
      {item("month", "Сар")}
    </div>
  );
}

async function Schedule({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // Both views depend on today: read the clock only at request time.
  const [params] = await Promise.all([searchParams, connection()]);
  if (param(params, "view") === "month") {
    const requested = param(params, "month");
    const month = requested && /^\d{4}-\d{2}$/.test(requested) ? `${requested}-01` : `${ubToday().slice(0, 7)}-01`;
    return <ScheduleMonth month={month} viewToggle={<ViewToggle view="month" />} />;
  }
  return <Week params={params} />;
}

async function Week({ params }: { params: SearchParams }) {
  const user = await requireUser();
  const today = ubToday();
  const requested = param(params, "week");
  const weekStart = startOfWeek(requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : today);
  const teacherId = param(params, "teacher");

  const supabase = await createClient();
  let query = supabase
    .from("class_sessions")
    .select("id, starts_at, ends_at, status, teacher_id, teachers(full_name, color), groups(code, courses(name), class_stages(name, start_date, end_date))")
    .gte("starts_at", ubInstant(weekStart).toISOString())
    .lt("starts_at", ubInstant(addDays(weekStart, 7)).toISOString())
    .order("starts_at");
  if (teacherId) query = query.eq("teacher_id", teacherId);
  // A teacher's timetable is the lessons they teach (RLS would also show classes they once covered).
  else if (user.role === "teacher" && user.teacherId) query = query.eq("teacher_id", user.teacherId);

  const [sessionsResult, allTeachers] = await Promise.all([query, getTeacherNames()]);
  if (sessionsResult.error) throw new Error(sessionsResult.error.message);
  const sessions = await withTeacherNames(sessionsResult.data);
  const teachers = allTeachers.filter((t) => t.is_active);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const byDay = new Map(days.map((d) => [d, [] as typeof sessions]));
  for (const s of sessions) {
    const p = ubParts(s.starts_at);
    const key = `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
    byDay.get(key)?.push(s);
  }
  const keep = { teacher: teacherId };
  const href = (week: string) => {
    const qs = new URLSearchParams({ week });
    for (const [k, v] of Object.entries(keep)) if (v) qs.set(k, v);
    return `/schedule?${qs}`;
  };
  const hours = sessions.reduce(
    (sum, s) => sum + (s.status === "cancelled" ? 0 : (new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 3_600_000),
    0,
  );
  const nowParts = ubParts(new Date());
  const nowMinute = nowParts.hour * 60 + nowParts.minute;

  return (
    <Panel bodyClassName="p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <ViewToggle view="week" />
          <Link href={href(addDays(weekStart, -7))} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            Өмнөх
          </Link>
          <Link href={href(startOfWeek(today))} className={buttonClasses({ variant: "ghost", size: "sm" })}>
            Энэ 7 хоног
          </Link>
          <Link href={href(addDays(weekStart, 7))} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            Дараах
          </Link>
          <span className="tabular ml-2 text-sm font-medium text-ink">
            {formatDayMonth(weekStart)} – {formatDayMonth(addDays(weekStart, 6))}
          </span>
          <span className="text-[13px] text-ink-muted">
            , {sessions.length} хичээл, {Math.round(hours)} цаг
          </span>
        </div>
        {user.role !== "teacher" ? (
          <Form action="/schedule" className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="week" value={weekStart} />
            <Select name="teacher" defaultValue={teacherId ?? ""} aria-label="Багш" className="h-8 w-44 text-[13px]">
              <option value="">Бүх багш</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.full_name}
                </option>
              ))}
            </Select>
            <button type="submit" className={buttonClasses({ variant: "secondary", size: "sm" })}>
              Шүүх
            </button>
          </Form>
        ) : null}
      </div>

      <div className="overflow-x-auto">
        <div className="grid min-w-[980px] grid-cols-[56px_repeat(7,minmax(0,1fr))]">
          <div className="border-b border-line" />
          {days.map((d) => (
            <div key={d} className={cn("border-b border-l border-line px-2 py-2 text-center", d === today && "bg-accent-soft")}>
              <span className={cn("block text-[13px] font-medium", d === today ? "text-accent" : "text-ink")}>{weekdayLabels[isoWeekday(d)]}</span>
              <span className="tabular block text-xs text-ink-muted">{formatDayMonth(d)}</span>
            </div>
          ))}

          <div className="relative" style={{ height: (DAY_END - DAY_START) * SLOT_PX }}>
            {HOURS.map((h) => (
              <span key={h} className="tabular absolute right-2 -translate-y-1/2 text-[11px] text-ink-faint" style={{ top: (h * 60 - DAY_START) * SLOT_PX }}>
                {String(h).padStart(2, "0")}:00
              </span>
            ))}
          </div>
          {days.map((d) => (
            <div key={d} className="relative border-l border-line" style={{ height: (DAY_END - DAY_START) * SLOT_PX }}>
              {HOURS.map((h) => (
                <span key={h} aria-hidden className="absolute inset-x-0 h-px bg-line/70" style={{ top: (h * 60 - DAY_START) * SLOT_PX }} />
              ))}
              {d === today && nowMinute > DAY_START && nowMinute < DAY_END ? (
                <span aria-hidden className="absolute inset-x-0 z-10 h-0.5 bg-negative" style={{ top: (nowMinute - DAY_START) * SLOT_PX }} />
              ) : null}
              {layoutDay(byDay.get(d) ?? []).map(({ session: s, column, columns }) => {
                const a = ubParts(s.starts_at);
                const b = ubParts(s.ends_at);
                const start = a.hour * 60 + a.minute;
                const end = b.hour * 60 + b.minute;
                const color = s.teachers?.color ?? "#8b94a6";
                return (
                  <Link
                    key={s.id}
                    href={`/sessions/${s.id}`}
                    className={cn(
                      "absolute overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 leading-tight hover:brightness-95",
                      "focus-visible:z-20 focus-visible:outline-2 focus-visible:outline-accent",
                      s.status === "cancelled" && "line-through opacity-45",
                    )}
                    style={{
                      top: (Math.max(start, DAY_START) - DAY_START) * SLOT_PX + 1,
                      height: Math.max((Math.min(end, DAY_END) - Math.max(start, DAY_START)) * SLOT_PX - 2, 18),
                      left: `calc(${(column / columns) * 100}% + 2px)`,
                      width: `calc(${100 / columns}% - 4px)`,
                      borderLeftColor: color,
                      background: `color-mix(in oklab, ${color} 13%, white)`,
                    }}
                    title={`${s.groups?.code}, ${lessonName(s)}, ${formatTime(s.starts_at)}–${formatTime(s.ends_at)}, ${s.teachers?.full_name ?? "багшгүй"}`}
                  >
                    <span className="block truncate text-[12px] font-semibold text-ink">{s.groups?.code}</span>
                    <span className="tabular block truncate text-[11px] text-ink-muted">
                      {formatTime(s.starts_at)}–{formatTime(s.ends_at)}
                    </span>
                    <span className="block truncate text-[11px] text-ink">{lessonName(s)}</span>
                    <span className="block truncate text-[11px] font-medium text-ink">{s.teachers?.full_name ?? "Багшгүй"}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

/** What is taught that day: the stage the class is in (Grammar, Academic reading, IELTS), or its course. */
function lessonName(s: {
  starts_at: string;
  groups: { courses: { name: string } | null; class_stages: { name: string; start_date: string; end_date: string }[] } | null;
}) {
  const day = ubDate(s.starts_at);
  return s.groups?.class_stages.find((c) => c.start_date <= day && day <= c.end_date)?.name ?? s.groups?.courses?.name ?? "";
}

/** Places overlapping lessons side by side: each cluster of overlaps shares the column width. */
function layoutDay<T extends { starts_at: string; ends_at: string }>(items: T[]) {
  const sorted = items.toSorted((a, b) => a.starts_at.localeCompare(b.starts_at));
  const result: { session: T; column: number; columns: number }[] = [];
  let cluster: { session: T; column: number }[] = [];
  let clusterEnd = "";
  const flush = () => {
    const columns = Math.max(1, ...cluster.map((c) => c.column + 1));
    for (const c of cluster) result.push({ ...c, columns });
    cluster = [];
  };
  for (const s of sorted) {
    if (cluster.length && s.starts_at >= clusterEnd) {
      flush();
      clusterEnd = "";
    }
    const used = new Set(cluster.filter((c) => c.session.ends_at > s.starts_at).map((c) => c.column));
    let column = 0;
    while (used.has(column)) column++;
    cluster.push({ session: s, column });
    if (s.ends_at > clusterEnd) clusterEnd = s.ends_at;
  }
  if (cluster.length) flush();
  return result;
}
