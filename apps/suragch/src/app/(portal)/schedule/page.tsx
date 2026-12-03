import {
  attendanceLabels,
  attendanceTones,
  formatDayMonth,
  formatPercent,
  formatTime,
  sessionStatusLabels,
  ubDate,
  ubParts,
  ubToday,
  weekdayLabels,
} from "@eam/db";
import { Badge, buttonClasses, cn } from "@eam/ui";
import { CalendarOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { Meter } from "@/components/visuals";
import { getAttendance, getMe, getSchedule, type Lesson } from "@/lib/data";

export const metadata: Metadata = { title: "Хуваарь ба ирц" };

export default function SchedulePage() {
  return (
    <>
      <PageHeader
        title="Хуваарь ба ирц"
        description="Ойрын 2 долоо хоногийн хичээл, ирцийн түүх"
        actions={
          <Link href="/requests/new?kind=leave" className={buttonClasses({ variant: "secondary", className: "hidden sm:inline-flex" })}>
            <CalendarOff aria-hidden />
            Чөлөө авах
          </Link>
        }
      />
      <Suspense fallback={<Loading className="h-[480px]" />}>
        <Schedule />
      </Suspense>
    </>
  );
}

async function Schedule() {
  const [{ me }, { upcoming, past }, attendance] = await Promise.all([getMe(), getSchedule(14, 14), getAttendance()]);
  if (!me) return <NotLinked />;
  const today = ubToday();
  const days = new Map<string, Lesson[]>();
  for (const s of upcoming) {
    const key = ubDate(s.starts_at);
    days.set(key, [...(days.get(key) ?? []), s]);
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
        <Card title="Удахгүй болох">
          {days.size ? (
            <ol className="flex flex-col gap-5">
              {[...days].map(([date, lessons]) => (
                <li key={date}>
                  <h3 className={cn("mb-2 text-[13px] font-semibold", date === today ? "text-accent-strong" : "text-ink-muted")}>
                    {date === today ? "Өнөөдөр" : weekdayLabels[ubParts(lessons[0]!.starts_at).weekday]}, {formatDayMonth(date)}
                  </h3>
                  <ul className="flex flex-col gap-2">
                    {lessons.map((s) => (
                      <LessonRow key={s.session_id} lesson={s} />
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-[14px] text-ink-muted">Ойрын 2 долоо хоногт хичээл алга.</p>
          )}
        </Card>
        <Card title="Өнгөрсөн 2 долоо хоног">
          {past.length ? (
            <ul className="-my-2 divide-y divide-line">
              {past.map((s) => (
                <li key={s.session_id} className={cn("flex items-center justify-between gap-3 py-2.5", s.status === "cancelled" && "opacity-60")}>
                  <span className="min-w-0">
                    <span className="tabular block text-[14px] font-medium text-ink">
                      {formatDayMonth(s.starts_at)}, {formatTime(s.starts_at)}
                    </span>
                    <span className="block truncate text-[13px] text-ink-muted">{s.topic ?? s.course_name}</span>
                  </span>
                  {s.status === "cancelled" ? (
                    <Badge>{sessionStatusLabels.cancelled}</Badge>
                  ) : s.attendance ? (
                    <Badge tone={attendanceTones[s.attendance]}>{attendanceLabels[s.attendance]}</Badge>
                  ) : (
                    <span className="text-[12px] text-ink-faint">Бүртгээгүй</span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-ink-muted">Хичээл алга.</p>
          )}
        </Card>
      </div>

      <Card title="Ирц, анги бүрээр">
        {attendance.length ? (
          <ul className="flex flex-col gap-5">
            {attendance.map((a) => (
              <li key={a.group_code}>
                <div className="flex items-baseline justify-between gap-2 text-[14px]">
                  <span className="min-w-0 truncate font-medium text-ink">{a.course_name}</span>
                  <span className="tabular font-semibold text-ink">{formatPercent(a.rate)}</span>
                </div>
                <Meter value={Number(a.rate ?? 0)} max={100} label={`${a.course_name} ирц`} className="mt-2" />
                <p className="tabular mt-1.5 text-[12px] text-ink-muted">
                  {a.present} ирсэн, {a.late} хоцорсон, {a.absent} тасалсан, {a.excused} чөлөөтэй
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-ink-muted">Ирцийн мэдээлэл алга.</p>
        )}
      </Card>
    </div>
  );
}

function LessonRow({ lesson: s }: { lesson: Lesson }) {
  const cancelled = s.status === "cancelled";
  return (
    <li className={cn("flex items-center gap-4 rounded-xl border border-line px-4 py-3", cancelled && "opacity-60")}>
      <span className="tabular w-[92px] shrink-0 text-[15px] font-semibold text-ink">
        {formatTime(s.starts_at)}–{formatTime(s.ends_at)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-ink">{s.course_name}</span>
        <span className="block truncate text-[13px] text-ink-muted">{[s.topic, s.room_name, s.teacher_name].filter(Boolean).join(", ")}</span>
      </span>
      {cancelled ? <Badge>{sessionStatusLabels.cancelled}</Badge> : s.attendance === "excused" ? <Badge tone="violet">{attendanceLabels.excused}</Badge> : null}
    </li>
  );
}
