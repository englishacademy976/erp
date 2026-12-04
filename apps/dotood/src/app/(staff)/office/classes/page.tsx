import { formatDate, formatDayMonth, formatNumber, formatTime, ubToday, weekdayShort } from "@eam/db";
import { buttonClasses, cn, EmptyState, Field, focusRing, Input, linkClasses, Panel, Select } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { assignClass } from "@/app/(staff)/groups/actions";
import { addRoom } from "@/app/(staff)/settings/actions";
import { ActionForm } from "@/components/action-form";
import { AssignClass } from "@/components/assign-class";
import { DialogButton } from "@/components/dialog";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { MANAGERS, withRole } from "@/lib/auth";
import { busyDuring, weeklyHours } from "@/lib/clashes";
import { getAllocation } from "@/lib/data/groups";

export const metadata: Metadata = { title: "Анги хуваарилалт" };

const DAYS = [1, 2, 3, 4, 5, 6, 7];

type Allocation = Awaited<ReturnType<typeof getAllocation>>;
type Class = Allocation["classes"][number];

/** The training office gives classes to teachers: everyone's week side by side, then each class with its teacher and room. */
export default function ClassAllocationPage() {
  return (
    <>
      <PageHeader
        title="Анги хуваарилалт"
        description="Багш бүрийн долоо хоног, анги бүрийн багш ба танхим."
        actions={
          <>
            <Suspense fallback={null}>
              <NewRoom />
            </Suspense>
            <Link href="/groups/new" className={buttonClasses()}>
              Анги нээх
            </Link>
          </>
        }
      />
      <Suspense fallback={<BodySkeleton height={720} />}>
        <Board />
      </Suspense>
    </>
  );
}

async function NewRoom() {
  const [, { branches }] = await withRole(MANAGERS, getAllocation());
  return (
    <DialogButton label="Танхим нэмэх" title="Танхим нэмэх" variant="secondary" size="sm">
      <ActionForm action={addRoom} submitLabel="Нэмэх">
        <Field label="Нэр" htmlFor="room-name">
          <Input id="room-name" name="name" placeholder="ж: 301 тоот" required maxLength={60} />
        </Field>
        <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-4">
          <Field label="Салбар" htmlFor="room-branch">
            <Select id="room-branch" name="branch_id" defaultValue={branches[0]?.id}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Суудал" htmlFor="room-capacity">
            <Input id="room-capacity" name="capacity" type="number" min={1} max={200} required defaultValue={14} />
          </Field>
        </div>
      </ActionForm>
    </DialogButton>
  );
}

/** Hours a week a teacher is in class now; classes still to start are not counted. */
function hoursNow(classes: Class[], teacherId: string, today: string) {
  const hours = classes.filter((c) => c.teacher_id === teacherId && c.start_date <= today).reduce((sum, c) => sum + weeklyHours(c), 0);
  return formatNumber(hours, hours % 1 ? 1 : 0);
}

async function Board() {
  const [, allocation] = await withRole(MANAGERS, getAllocation());
  const { classes, teachers, names, rooms } = allocation;
  const unassigned = classes.filter((c) => !c.teacher_id);
  const assigned = classes.filter((c) => c.teacher_id);
  const today = ubToday();
  const teacherOptions = teachers.map((t) => ({ id: t.id, name: `${t.full_name} (${hoursNow(classes, t.id, today)} цаг)` }));
  // What needs a teacher first, then what is running, then what starts later.
  const ordered = [...unassigned, ...assigned.filter((c) => c.start_date <= today), ...assigned.filter((c) => c.start_date > today)];
  const roomOptions = rooms.map((r) => ({ id: r.id, name: r.branches?.name ? `${r.name} (${r.branches.name})` : r.name }));

  return (
    <div className="flex flex-col gap-6">
      <TeacherWeek {...allocation} />
      <Panel
        title="Ангиуд"
        description={unassigned.length ? `${unassigned.length} анги багшгүй байна` : `${classes.length} анги, бүгд багштай`}
        bodyClassName="p-0"
      >
        {classes.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {ordered.map((c) => {
              const busy = busyDuring(c, classes);
              const former = c.teacher_id && !teachers.some((t) => t.id === c.teacher_id) ? c.teacher_id : null;
              return (
                <li key={c.id} className="grid items-center gap-x-4 gap-y-2 px-6 py-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_200px_210px_220px]">
                  <span className="min-w-0 leading-tight">
                    <Link href={`/groups/${c.id}`} className={cn("rounded-sm text-[15px] font-semibold text-ink hover:text-accent", focusRing)}>
                      {c.code}
                    </Link>
                    <span className="mt-0.5 block truncate text-[13px] text-ink-muted">
                      {c.details?.course_name}, {c.details?.enrolled}/{c.details?.capacity} сурагч
                    </span>
                  </span>
                  <span className="leading-tight">
                    <span className="tabular block text-[13px] font-medium text-ink">
                      {c.weekdays.map((d) => weekdayShort[d]).join(", ")} {formatTime(c.start_time)}–{formatTime(c.end_time)}
                    </span>
                    <span className="tabular mt-0.5 block text-[13px] text-ink-muted">
                      {formatDate(c.start_date)} – {formatDate(c.end_date)}
                    </span>
                  </span>
                  <AssignClass
                    action={assignClass.bind(null, c.id)}
                    code={c.code}
                    teacherId={c.teacher_id}
                    roomId={c.room_id}
                    teachers={former ? [...teacherOptions, { id: former, name: `${names.get(former)} (ажиллахгүй)` }] : teacherOptions}
                    rooms={roomOptions}
                    busyTeachers={busy.teachers}
                    busyRooms={busy.rooms}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Анги алга">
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
function TeacherWeek({ classes, teachers, shifts }: Allocation) {
  const today = ubToday();
  return (
    <Panel
      title="Багш нарын цаг"
      description="Саарал цаг нь ажиллах цаг, өнгөтэй нь хичээл. Тасархай хүрээтэй анги хараахан эхлээгүй."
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
              const own = classes.filter((c) => c.teacher_id === t.id);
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
                      {own.filter((c) => c.start_date <= today).length} анги, {hoursNow(classes, t.id, today)} цаг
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
                          .filter((c) => c.weekdays.includes(d))
                          .map((c) => (
                            <Lesson key={c.id} lesson={c} color={t.color} later={c.start_date > today} />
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

function Lesson({ lesson: c, color, later }: { lesson: Class; color: string; later: boolean }) {
  return (
    <Link
      href={`/groups/${c.id}`}
      className={cn("block rounded-md border px-1.5 py-1 leading-tight text-ink transition-opacity hover:opacity-75", later && "border-dashed", focusRing)}
      style={{ borderColor: later ? color : "transparent", background: later ? undefined : `color-mix(in srgb, ${color} 16%, white)` }}
    >
      <span className="tabular block text-[11px]">
        {formatTime(c.start_time)}–{formatTime(c.end_time)}
      </span>
      <span className="block truncate text-[12px] font-semibold">{c.code}</span>
      {later ? <span className="block text-[11px] text-ink-muted">{formatDayMonth(c.start_date)}</span> : null}
    </Link>
  );
}
