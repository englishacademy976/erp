import { attendanceLabels, attendanceTones, formatDayMonth, formatPercent, formatTime, sessionStatusLabels, ubParts, weekdayShort } from "@eam/db";
import { Badge } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ChildSwitcher } from "@/components/child-switcher";
import { Card, Loading, PageTitle } from "@/components/page-title";
import { getActiveStudent, getAttendance, getSchedule, type Lesson } from "@/lib/data";

export const metadata: Metadata = { title: "Хуваарь" };

export default function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  return (
    <>
      <PageTitle title="Хуваарь ба ирц" />
      <Suspense fallback={<Loading />}>
        <Schedule searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Schedule({ searchParams }: { searchParams: PageProps<"/schedule">["searchParams"] }) {
  const params = await searchParams;
  const { students, active } = await getActiveStudent(typeof params.child === "string" ? params.child : undefined);
  if (!active) return null;
  const [{ upcoming, past }, attendance] = await Promise.all([getSchedule(active.student_id, 14, 14), getAttendance(active.student_id)]);

  return (
    <div className="flex flex-col gap-4">
      <ChildSwitcher kids={students} active={active.student_id} path="/schedule" />

      <Card title="Ирц, анги бүрээр">
        <ul className="flex flex-col gap-3">
          {attendance.map((a) => (
            <li key={a.group_code}>
              <div className="flex items-baseline justify-between gap-2 text-[14px]">
                <span className="font-medium">{a.course_name}</span>
                <span className="tabular font-semibold">{formatPercent(a.rate)}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-sunken">
                <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(Number(a.rate ?? 0), 100)}%` }} />
              </div>
              <p className="tabular mt-1 text-[12px] text-ink-muted">
                {a.present} ирсэн · {a.late} хоцорсон · {a.absent} тасалсан · {a.excused} чөлөөтэй
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Удахгүй">
        <Lessons rows={upcoming} />
      </Card>
      <Card title="Сүүлийн 2 долоо хоног">
        <Lessons rows={past} />
      </Card>
    </div>
  );
}

function Lessons({ rows }: { rows: Lesson[] }) {
  if (!rows.length) return <p className="text-[14px] text-ink-muted">Хичээл алга.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map((s) => (
        <li key={s.session_id} className={`flex items-center justify-between gap-3 py-2.5 ${s.status === "cancelled" ? "opacity-50" : ""}`}>
          <span className="min-w-0">
            <span className="tabular block text-[14px] font-medium">
              {weekdayShort[ubParts(s.starts_at).weekday]} {formatDayMonth(s.starts_at)}, {formatTime(s.starts_at)}
            </span>
            <span className="block truncate text-[13px] text-ink-muted">
              {s.course_name}
              {s.topic ? ` · ${s.topic}` : ""}
            </span>
          </span>
          {s.status === "cancelled" ? (
            <Badge>{sessionStatusLabels.cancelled}</Badge>
          ) : s.attendance ? (
            <Badge tone={attendanceTones[s.attendance]}>{attendanceLabels[s.attendance]}</Badge>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
