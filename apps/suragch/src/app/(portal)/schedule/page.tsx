import { attendanceLabels, attendanceTones, formatPercent, formatTime, sessionStatusLabels, ubParts, weekdayShort } from "@eam/db";
import { Badge, buttonClasses, cn } from "@eam/ui";
import { CalendarOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { Pie } from "@/components/visuals";
import { getAttendance, getMe, getSchedule, type Lesson } from "@/lib/data";

export const metadata: Metadata = { title: "Хуваарь ба ирц" };

export default function SchedulePage() {
  return (
    <>
      <PageHeader
        title="Хуваарь ба ирц"
        description="Ойрын 2 долоо хоногийн хичээл, ирцийн түүх"
        actions={
          <Link href="/requests/new?kind=leave" className={buttonClasses({ variant: "secondary", className: "h-11 px-5" })}>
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
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-6">
      <Card title="Удахгүй" count={upcoming.length}>
        {upcoming.length ? (
          <ul className="flex flex-col gap-2.5">
            {upcoming.map((s) => (
              <LessonRow key={s.session_id} lesson={s} />
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-ink-muted">Ойрын 2 долоо хоногт хичээл алга.</p>
        )}
      </Card>

      <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
        <Card title="Ирц">
          {attendance.length ? (
            <ul className="flex flex-col gap-6">
              {attendance.map((a) => (
                <li key={a.group_code} className="flex items-center gap-5">
                  <Pie share={Number(a.rate ?? 0) / 100} tone="honey" className="size-20 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[28px] leading-none font-medium text-ink">{formatPercent(a.rate, 0)}</p>
                    <p className="mt-2 text-[14px] font-medium text-ink">{a.group_code}</p>
                    <p className="mt-0.5 text-[13px] text-ink-muted">
                      {a.present} ирсэн, {a.late} хоцорсон, {a.absent} тасалсан, {a.excused} чөлөөтэй
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-ink-muted">Анхны хичээлийн дараа ирц энд харагдана.</p>
          )}
        </Card>
        <Card title="Өнгөрсөн 2 долоо хоног">
          {past.length ? (
            <ul className="flex flex-col gap-2.5">
              {past.map((s) => (
                <LessonRow key={s.session_id} lesson={s} past />
              ))}
            </ul>
          ) : (
            <p className="text-[14px] text-ink-muted">Хичээл алга.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

/** A lesson with its day on a tile, like a leaf of a calendar. */
function LessonRow({ lesson: s, past = false }: { lesson: Lesson; past?: boolean }) {
  const cancelled = s.status === "cancelled";
  const { weekday, day } = ubParts(s.starts_at);
  return (
    <li className={cn("flex items-center gap-4 rounded-[22px] p-2.5 pr-5", cancelled || past ? "bg-sunken" : "bg-mint")}>
      <span
        className={cn(
          "grid size-14 shrink-0 place-content-center rounded-[18px] text-center leading-none",
          cancelled || past ? "bg-surface text-ink-muted" : "bg-mint-mid text-mint-ink",
        )}
      >
        <span className="text-[12px] font-medium">{weekdayShort[weekday]}</span>
        <span className="mt-1 text-[20px] font-semibold">{day}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16px] font-medium text-ink">
          {formatTime(s.starts_at)}–{formatTime(s.ends_at)}
        </span>
        <span className="block truncate text-[13px] text-ink-muted">{[s.topic ?? s.group_code, s.room_name, s.teacher_name].filter(Boolean).join(", ")}</span>
      </span>
      {cancelled ? (
        <Badge className="bg-surface">{sessionStatusLabels.cancelled}</Badge>
      ) : s.attendance ? (
        <Badge tone={attendanceTones[s.attendance]}>{attendanceLabels[s.attendance]}</Badge>
      ) : past ? (
        <span className="text-[13px] text-ink-muted">Бүртгээгүй</span>
      ) : null}
    </li>
  );
}
