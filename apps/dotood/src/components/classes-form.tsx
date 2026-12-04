"use client";

import { courseStages, stageMonths } from "@eam/core";
import { addDays, addMonths, formatMNT, weekdayShort } from "@eam/db";
import { Button, cn, Field, Input, Select } from "@eam/ui";
import { Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { busyDuring, type Slot } from "@/lib/clashes";
import type { ActionState } from "@/lib/forms";

type Course = { id: string; code: string; name: string; total_sessions: number; session_minutes: number; price: number; stages: unknown };
type Option = { id: string; name: string };

/** Null: follow the suggestion (from the course, the dates and the weekdays) until someone types their own. */
type Row = { key: number; code: string | null; weekdays: number[]; start: string; end: string | null; endDate: string | null; teacher: string; room: string };

const courseLength = (c: Course) => {
  const months = stageMonths(courseStages(c.stages));
  return months ? `${months} сар` : `${c.total_sessions} хичээл`;
};

const LAST_LESSON_ENDS = 22 * 60;
const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * Opens one or many classes of a course. The course, start date and seats are shared; each class has its own name, days, time,
 * teacher and room. A teacher or room already taken at that time, by another class or by one above in this form, is greyed out.
 */
export function ClassesForm({
  action,
  courses,
  teachers,
  rooms,
  branches,
  taken,
  today,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  courses: Course[];
  teachers: Option[];
  rooms: Option[];
  branches: Option[];
  taken: Slot[];
  today: string;
}) {
  const [courseId, setCourseId] = useState(courses.length === 1 ? courses[0].id : "");
  const [branch, setBranch] = useState(branches[0]?.id ?? "");
  const [startDate, setStartDate] = useState(today);
  const [capacity, setCapacity] = useState("14");
  const [rows, setRows] = useState<Row[]>([{ key: 0, code: null, weekdays: [1, 3, 5], start: "18:00", end: null, endDate: null, teacher: "", room: "" }]);
  const course = courses.find((c) => c.id === courseId);
  // A course in stages lasts its months however often the class meets; others run until their lessons are done.
  const months = Math.round(stageMonths(courseStages(course?.stages)));

  const classes = rows.map((row, i) => {
    const weeks = course && row.weekdays.length ? Math.ceil(course.total_sessions / row.weekdays.length) : 0;
    const suggested = course ? `${course.code}-${startDate.slice(2, 4)}${startDate.slice(5, 7)}${rows.length > 1 ? `-${i + 1}` : ""}` : "";
    return {
      id: `row-${row.key}`,
      code: row.code ?? suggested,
      course_id: courseId,
      branch_id: branch || null,
      teacher_id: row.teacher || null,
      room_id: row.room || null,
      weekdays: row.weekdays,
      start_date: startDate,
      end_date: row.endDate ?? (months ? addDays(addMonths(startDate, months), -1) : weeks ? addDays(startDate, weeks * 7 - 1) : startDate),
      start_time: row.start,
      end_time: row.end ?? toTime(toMinutes(row.start) + (course?.session_minutes ?? 90)),
      capacity,
    };
  });

  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const add = () =>
    setRows((all) => {
      const last = all[all.length - 1];
      const key = Math.max(...all.map((row) => row.key)) + 1;
      // The next class usually follows on from the last with the same teacher; late in the evening it needs another one instead.
      const next = classes[classes.length - 1].end_time;
      const fits = next > last.start && toMinutes(next) + (course?.session_minutes ?? 90) <= LAST_LESSON_ENDS;
      return [...all, { ...last, key, code: null, end: null, endDate: null, ...(fits ? { start: next } : { teacher: "", room: "" }) }];
    });

  return (
    <ActionForm
      action={action}
      submitLabel={rows.length > 1 ? `${rows.length} анги нээх` : "Анги нээх"}
      footerClassName="border-t border-line pt-4"
      secondary={
        <Button variant="secondary" onClick={add}>
          <Plus aria-hidden />
          Өөр анги нэмэх
        </Button>
      }
    >
      <input type="hidden" name="classes" value={JSON.stringify(classes)} />
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_160px_96px]">
        <Field label="Хөтөлбөр" htmlFor="course_id">
          <Select id="course_id" required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="" disabled>
              Сонгох
            </option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({courseLength(c)}, {formatMNT(c.price)})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Салбар" htmlFor="branch_id">
          <Select id="branch_id" value={branch} onChange={(e) => setBranch(e.target.value)}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Эхлэх огноо" htmlFor="start_date">
          <Input id="start_date" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value || today)} />
        </Field>
        <Field label="Суудал" htmlFor="capacity">
          <Input id="capacity" type="number" min={1} max={60} required value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        </Field>
      </div>

      <ol className="flex flex-col gap-3">
        {rows.map((row, i) => (
          <ClassRow
            key={row.key}
            row={row}
            slot={classes[i]}
            busy={busyDuring(classes[i], [...taken, ...classes.slice(0, i)])}
            teachers={teachers}
            rooms={rooms}
            onChange={(patch) => change(row.key, patch)}
            onRemove={rows.length > 1 ? () => setRows((all) => all.filter((r) => r.key !== row.key)) : undefined}
          />
        ))}
      </ol>
    </ActionForm>
  );
}

function ClassRow({
  row,
  slot,
  busy,
  teachers,
  rooms,
  onChange,
  onRemove,
}: {
  row: Row;
  slot: Slot;
  busy: { teachers: string[]; rooms: string[] };
  teachers: Option[];
  rooms: Option[];
  onChange: (patch: Partial<Row>) => void;
  onRemove?: () => void;
}) {
  const id = useId();
  const toggle = (day: number) =>
    onChange({ weekdays: row.weekdays.includes(day) ? row.weekdays.filter((d) => d !== day) : [...row.weekdays, day].toSorted((a, b) => a - b) });
  return (
    <li className="relative rounded-xl border border-line-strong p-4">
      {onRemove ? (
        <Button variant="ghost" size="sm" onClick={onRemove} className="absolute top-2 right-2 size-8 px-0">
          <X aria-hidden />
          <span className="sr-only">{slot.code} ангийг хасах</span>
        </Button>
      ) : null}
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto_108px_108px]">
        <Field label="Ангийн нэр" htmlFor={`${id}-code`} className="max-lg:col-span-2">
          <Input id={`${id}-code`} required maxLength={40} value={slot.code} placeholder="ж: 7А анги" onChange={(e) => onChange({ code: e.target.value })} />
        </Field>
        <fieldset className="min-w-0 max-lg:col-span-2">
          <legend className="mb-1.5 text-[13px] font-medium text-ink">Гараг</legend>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => {
              const on = row.weekdays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(day)}
                  className={cn(
                    "h-10 w-10 min-w-0 shrink cursor-pointer rounded-lg border text-[13px] font-medium transition-colors",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                    on ? "border-accent bg-accent text-white" : "border-line-strong bg-surface text-ink-muted hover:text-ink",
                  )}
                >
                  {weekdayShort[day]}
                </button>
              );
            })}
          </div>
        </fieldset>
        <Field label="Эхлэх цаг" htmlFor={`${id}-start`}>
          <Input id={`${id}-start`} type="time" required step={300} value={row.start} onChange={(e) => onChange({ start: e.target.value || row.start })} />
        </Field>
        <Field label="Дуусах цаг" htmlFor={`${id}-end`}>
          <Input id={`${id}-end`} type="time" required step={300} value={slot.end_time} onChange={(e) => onChange({ end: e.target.value || null })} />
        </Field>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_160px]">
        <Field label="Багш" htmlFor={`${id}-teacher`}>
          <Choice
            id={`${id}-teacher`}
            value={row.teacher}
            empty="Дараа хуваарилна"
            options={teachers}
            busy={busy.teachers}
            onChange={(teacher) => onChange({ teacher })}
          />
        </Field>
        <Field label="Танхим" htmlFor={`${id}-room`}>
          <Choice id={`${id}-room`} value={row.room} empty="Дараа сонгоно" options={rooms} busy={busy.rooms} onChange={(room) => onChange({ room })} />
        </Field>
        <Field label="Дуусах огноо" htmlFor={`${id}-end-date`}>
          <Input
            id={`${id}-end-date`}
            type="date"
            required
            value={row.endDate ?? (slot.end_date > slot.start_date ? slot.end_date : "")}
            onChange={(e) => onChange({ endDate: e.target.value || null })}
          />
        </Field>
      </div>
      {slot.weekdays.length ? null : <p className="mt-2 text-[13px] text-negative">Хичээллэх гарагаа сонгоно уу.</p>}
    </li>
  );
}

/** A select whose taken options cannot be picked. One that was free and became taken stays visible, marked. */
function Choice({
  id,
  value,
  empty,
  options,
  busy,
  onChange,
}: {
  id: string;
  value: string;
  empty: string;
  options: Option[];
  busy: string[];
  onChange: (value: string) => void;
}) {
  const clash = Boolean(value) && busy.includes(value);
  return (
    <>
      <Select id={id} value={value} aria-invalid={clash || undefined} onChange={(e) => onChange(e.target.value)}>
        <option value="">{empty}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id} disabled={busy.includes(o.id)}>
            {o.name}
            {busy.includes(o.id) ? ", завгүй" : ""}
          </option>
        ))}
      </Select>
      {clash ? <p className="text-xs text-negative">Энэ цагт өөр ангитай давхцаж байна.</p> : null}
    </>
  );
}
