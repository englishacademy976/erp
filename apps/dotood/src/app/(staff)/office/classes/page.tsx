import { formatDate, formatDayMonth, formatNumber, formatTime, ubToday, weekdayShort } from "@eam/db";
import { buttonClasses, cn, EmptyState, focusRing, linkClasses, Panel } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { assignStage } from "@/app/(staff)/groups/actions";
import { AssignTeacher } from "@/components/assign-teacher";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { MANAGERS, withRole } from "@/lib/auth";
import { busyTeachers, weeklyHours, type Slot } from "@/lib/clashes";
import { getAllocation } from "@/lib/data/groups";

export const metadata: Metadata = { title: "Анги хуваарилалт" };

const DAYS = [1, 2, 3, 4, 5, 6, 7];

type Allocation = Awaited<ReturnType<typeof getAllocation>>;

/** The training office gives classes to teachers: everyone's week side by side, then each class with the teacher of every stage. */
export default function ClassAllocationPage() {
  return (
    <>
      <PageHeader
        title="Анги хуваарилалт"
        description="Багш бүрийн долоо хоног, анги бүрийн багш."
        actions={
          <Link href="/groups/new" className={buttonClasses()}>
            Анги нээх
          </Link>
        }
      />
      <Suspense fallback={<BodySkeleton height={720} />}>
        <Board />
      </Suspense>
    </>
  );
}

/** Hours a week a teacher is in class now; stages still to start are not counted. */
function hoursNow(slots: Slot[], teacherId: string, today: string) {
  const hours = slots.filter((s) => s.teacher_id === teacherId && s.start_date <= today).reduce((sum, s) => sum + weeklyHours(s), 0);
  return formatNumber(hours, hours % 1 ? 1 : 0);
}

async function Board() {
  const [, allocation] = await withRole(MANAGERS, getAllocation());
  const { classes, slots, teachers, names } = allocation;
  const today = ubToday();
  const options = teachers.map((t) => ({ id: t.id, name: `${t.full_name} (${hoursNow(slots, t.id, today)} цаг)` }));
  const waiting = slots.filter((s) => !s.teacher_id).length;

  return (
    <div className="flex flex-col gap-6">
      <TeacherWeek {...allocation} />
      <Panel
        title="Ангиуд"
        description={!classes.length ? undefined : waiting ? `${waiting} хэсэгт багш хуваарилаагүй` : `${classes.length} анги, бүгд багштай`}
        bodyClassName="p-0"
      >
        {classes.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {classes.map((c) => (
              <li key={c.id} className="grid items-start gap-x-6 gap-y-3 px-6 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
                <span className="min-w-0 leading-tight">
                  <Link href={`/groups/${c.id}`} className={cn("rounded-sm text-[15px] font-semibold text-ink hover:text-accent", focusRing)}>
                    {c.code}
                  </Link>
                  <span className="tabular mt-1 block text-[13px] text-ink">
                    {c.weekdays.map((d) => weekdayShort[d]).join(", ")} {formatTime(c.start_time)}–{formatTime(c.end_time)}
                  </span>
                  <span className="tabular mt-0.5 block text-[13px] text-ink-muted">
                    {formatDate(c.start_date)} – {formatDate(c.end_date)}, {c.students}/{c.capacity} сурагч
                  </span>
                </span>
                <ol className="grid gap-3 sm:grid-cols-3">
                  {c.class_stages.map((stage) => {
                    const slot = slots.find((s) => s.id === `${c.id}:${stage.position}`);
                    const former = stage.teacher_id && !teachers.some((t) => t.id === stage.teacher_id) ? stage.teacher_id : null;
                    return (
                      <li key={stage.position} className={cn("min-w-0", !slot && "opacity-60")}>
                        <span className="mb-1.5 block leading-tight">
                          <span className="block truncate text-[13px] font-semibold text-ink">{stage.name}</span>
                          <span className="tabular block text-[12px] text-ink-muted">
                            {formatDayMonth(stage.start_date)} – {formatDayMonth(stage.end_date)}
                          </span>
                        </span>
                        {slot ? (
                          <AssignTeacher
                            action={assignStage.bind(null, c.id, stage.position)}
                            label={`${c.code}, ${stage.name}: багш`}
                            teacherId={stage.teacher_id}
                            teachers={former ? [...options, { id: former, name: `${names.get(former)} (ажиллахгүй)` }] : options}
                            busy={busyTeachers(slot, slots)}
                          />
                        ) : (
                          <span className="text-[13px] text-ink-muted">{names.get(stage.teacher_id ?? "") ?? "Багшгүй"}, дууссан</span>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Анги алга" className="py-10">
            <Link href="/groups/new" className={linkClasses}>
              Анхны ангиа нээх
            </Link>
          </EmptyState>
        )}
      </Panel>
    </div>
  );
}

/** Each teacher's week: their working hours, and the classes in them. */
function TeacherWeek({ slots, teachers, shifts }: Allocation) {
  const today = ubToday();
  return (
    <Panel
      title="Багш нарын цаг"
      description="Өнгөтэй нь одоо орж буй хичээл. Тасархай хүрээтэй нь хараахан эхлээгүй."
      actions={
        <Link href="/schedule" className={linkClasses}>
          Өдрийн хуваарь
        </Link>
      }
      bodyClassName="p-0"
    >
      <div className="overflow-x-auto border-t border-line">
        <table className="w-full min-w-[1080px] table-fixed border-collapse text-left">
          <thead>
            <tr className="border-b border-line text-[13px] font-medium text-ink-muted">
              <th scope="col" className="sticky left-0 z-[1] w-48 bg-surface px-6 py-2.5 font-medium">
                Багш
              </th>
              {DAYS.map((d) => (
                <th key={d} scope="col" className="px-2 py-2.5 font-medium">
                  {weekdayShort[d]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {teachers.map((t) => {
              const own = slots.filter((s) => s.teacher_id === t.id).toSorted((a, b) => a.start_time.localeCompare(b.start_time));
              return (
                <tr key={t.id} className="border-b border-line align-top last:border-0">
                  <th scope="row" className="sticky left-0 z-[1] bg-surface px-6 py-3 font-normal">
                    <Link
                      href={`/teachers/${t.id}`}
                      className={cn("block truncate rounded-sm text-[14px] font-semibold text-ink hover:text-accent", focusRing)}
                    >
                      {t.full_name}
                    </Link>
                    <span className="tabular mt-0.5 block text-[12px] text-ink-muted">
                      {own.filter((s) => s.start_date <= today).length} анги, {hoursNow(slots, t.id, today)} цаг
                    </span>
                  </th>
                  {DAYS.map((d) => (
                    <td key={d} className="px-1.5 py-2.5">
                      <div className="flex flex-col gap-1">
                        {shifts
                          .filter((s) => s.teacher_id === t.id && s.weekday === d)
                          .map((s) => (
                            <span key={s.start_time} className="tabular px-1.5 text-[11px] text-ink-muted">
                              {formatTime(s.start_time)}–{formatTime(s.end_time)}
                            </span>
                          ))}
                        {own
                          .filter((s) => s.weekdays.includes(d))
                          .map((s) => (
                            <Lesson key={s.id} slot={s} color={t.color} later={s.start_date > today} />
                          ))}
                      </div>
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function Lesson({ slot, color, later }: { slot: Slot; color: string; later: boolean }) {
  return (
    <Link
      href={`/groups/${slot.id.split(":")[0]}`}
      className={cn("block rounded-md border px-1.5 py-1 leading-tight text-ink transition-opacity hover:opacity-75", later && "border-dashed", focusRing)}
      style={{ borderColor: later ? color : "transparent", background: later ? undefined : `color-mix(in srgb, ${color} 16%, white)` }}
    >
      <span className="tabular block text-[11px]">
        {formatTime(slot.start_time)}–{formatTime(slot.end_time)}
      </span>
      <span className="block truncate text-[12px] font-semibold">{slot.code}</span>
      {later ? <span className="block text-[11px] text-ink-muted">{formatDayMonth(slot.start_date)}</span> : null}
    </Link>
  );
}
