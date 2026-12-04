"use client";

import { courseStages, stageMonths, stagePlan } from "@eam/core";
import { formatDate, formatDayMonth, formatMNT, weekdayShort } from "@eam/db";
import { Button, cn, Field, Input, Select } from "@eam/ui";
import { Plus, X } from "lucide-react";
import { useId, useState } from "react";
import { ActionForm } from "@/components/action-form";
import { busyTeachers, timeAfter, type Slot } from "@/lib/clashes";
import type { ActionState } from "@/lib/forms";

type Course = { id: string; code: string; name: string; session_minutes: number; price: number; stages: unknown };
type Option = { id: string; full_name: string };
type Stage = ReturnType<typeof stagePlan>[number];

/** `code` null: follow the suggested name until someone types their own. `teachers`: one per stage of the course. */
type Row = { key: number; code: string | null; weekdays: number[]; start: string; teachers: string[] };

const LENGTHS = [60, 90, 120, 150, 180];
const LAST_LESSON_ENDS = "22:00";

/**
 * Opens one or many classes of a course. The office enters only the first day: the course says how long each stage lasts, so
 * every end date follows. Each stage has its own teacher; one who is already in class at that time is greyed out.
 */
export function ClassesForm({
  action,
  courses,
  teachers,
  taken,
  today,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  courses: Course[];
  teachers: Option[];
  taken: Slot[];
  today: string;
}) {
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [startDate, setStartDate] = useState(today);
  const course = courses.find((c) => c.id === courseId);
  const [minutes, setMinutes] = useState(course?.session_minutes ?? 90);
  const [rows, setRows] = useState<Row[]>([{ key: 0, code: null, weekdays: [1, 3, 5], start: "18:00", teachers: [] }]);
  const stages = stagePlan(courseStages(course?.stages), startDate);

  const name = (row: Row, i: number) =>
    row.code ?? (course ? `${course.code}-${startDate.slice(2, 4)}${startDate.slice(5, 7)}${rows.length > 1 ? `-${i + 1}` : ""}` : "");
  const slots = rows.map((row, i) =>
    stages.map((stage, j): Slot => ({
      id: `${row.key}:${j}`,
      code: name(row, i),
      teacher_id: row.teachers[j] || null,
      weekdays: row.weekdays,
      start_time: row.start,
      end_time: timeAfter(row.start, minutes),
      start_date: stage.start_date,
      end_date: stage.end_date,
    })),
  );

  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  const add = () =>
    setRows((all) => {
      const last = all[all.length - 1];
      const key = Math.max(...all.map((row) => row.key)) + 1;
      // The next class usually follows on from the last with the same teachers; late in the evening it needs others instead.
      const next = timeAfter(last.start, minutes);
      return [...all, { ...last, key, code: null, ...(timeAfter(next, minutes) <= LAST_LESSON_ENDS ? { start: next } : { teachers: [] }) }];
    });

  if (!courses.length) return <p className="text-[15px] text-ink-muted">Эхлээд «Хөтөлбөрүүд» хуудсанд хөтөлбөр нэмнэ үү.</p>;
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
      <input
        type="hidden"
        name="classes"
        value={JSON.stringify(
          rows.map((row, i) => ({
            code: name(row, i),
            weekdays: row.weekdays,
            start_time: row.start,
            teachers: stages.map((_, j) => row.teachers[j] || null),
          })),
        )}
      />
      <div className="grid grid-cols-2 gap-x-4 gap-y-4 lg:grid-cols-[minmax(0,1fr)_168px_128px_88px]">
        <Field label="Хөтөлбөр" htmlFor="course_id" className="max-lg:col-span-2">
          <Select
            id="course_id"
            name="course_id"
            required
            value={courseId}
            onChange={(e) => {
              setCourseId(e.target.value);
              setMinutes(courses.find((c) => c.id === e.target.value)?.session_minutes ?? minutes);
              setRows((all) => all.map((row) => ({ ...row, teachers: [] }))); // the stages changed
            }}
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({stageMonths(courseStages(c.stages))} сар{Number(c.price) ? `, ${formatMNT(c.price)}` : ""})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Эхлэх өдөр" htmlFor="start_date">
          <Input id="start_date" name="start_date" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value || today)} />
        </Field>
        <Field label="Нэг хичээл" htmlFor="minutes">
          <Select id="minutes" name="minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[...new Set([...LENGTHS, minutes])]
              .toSorted((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {m} мин
                </option>
              ))}
          </Select>
        </Field>
        <Field label="Суудал" htmlFor="capacity">
          <Input id="capacity" name="capacity" type="number" min={1} max={60} required defaultValue={14} />
        </Field>
      </div>

      <Plan stages={stages} />

      <ol className="flex flex-col gap-3">
        {rows.map((row, i) => (
          <ClassRow
            key={row.key}
            row={row}
            name={name(row, i)}
            ends={timeAfter(row.start, minutes)}
            stages={stages}
            busy={slots[i].map((slot) => busyTeachers(slot, [...taken, ...slots.slice(0, i).flat()]))}
            teachers={teachers}
            onChange={(patch) => change(row.key, patch)}
            onRemove={rows.length > 1 ? () => setRows((all) => all.filter((r) => r.key !== row.key)) : undefined}
          />
        ))}
      </ol>
    </ActionForm>
  );
}

/** The stages side by side, each as wide as it is long, with the dates they come to. */
function Plan({ stages }: { stages: Stage[] }) {
  if (!stages.length) return null;
  return (
    <div className="rounded-xl bg-accent-soft px-4 py-3">
      <ol className="flex gap-1">
        {stages.map((stage) => (
          <li key={stage.name} className="min-w-0" style={{ flex: `${stage.months} 1 0` }}>
            <span aria-hidden className="block h-1.5 rounded-full bg-accent" />
            <span className="mt-1.5 block text-[13px] leading-tight font-semibold text-ink">{stage.name}</span>
            <span className="tabular block text-[12px] text-ink-muted">{stage.months} сар</span>
          </li>
        ))}
      </ol>
      <p className="tabular mt-2 text-[13px] text-ink">
        Дуусах өдөр: <span className="font-semibold">{formatDate(stages[stages.length - 1].end_date)}</span>
      </p>
    </div>
  );
}

function ClassRow({
  row,
  name,
  ends,
  stages,
  busy,
  teachers,
  onChange,
  onRemove,
}: {
  row: Row;
  name: string;
  ends: string;
  stages: Stage[];
  busy: string[][];
  teachers: Option[];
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
          <span className="sr-only">{name} ангийг хасах</span>
        </Button>
      ) : null}
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto_168px]">
        <Field label="Ангийн нэр" htmlFor={`${id}-code`}>
          <Input id={`${id}-code`} required maxLength={40} value={name} placeholder="ж: 7А анги" onChange={(e) => onChange({ code: e.target.value })} />
        </Field>
        <fieldset className="min-w-0">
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
          <span className="flex items-center gap-2.5">
            <Input
              id={`${id}-start`}
              type="time"
              required
              step={300}
              value={row.start}
              onChange={(e) => onChange({ start: e.target.value || row.start })}
              className="w-28 shrink-0"
            />
            <span className="tabular text-[13px] text-ink-muted">–{ends}</span>
          </span>
        </Field>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {stages.map((stage, j) => {
          const value = row.teachers[j] ?? "";
          const clash = Boolean(value) && busy[j].includes(value);
          return (
            <Field
              key={stage.name}
              label={stages.length > 1 ? `${stage.name} багш` : "Багш"}
              htmlFor={`${id}-teacher-${j}`}
              hint={`${formatDayMonth(stage.start_date)} – ${formatDayMonth(stage.end_date)}`}
              error={clash ? "Энэ цагт өөр ангитай давхцаж байна." : undefined}
            >
              <Select
                id={`${id}-teacher-${j}`}
                value={value}
                aria-invalid={clash || undefined}
                onChange={(e) => onChange({ teachers: stages.map((_, k) => (k === j ? e.target.value : (row.teachers[k] ?? ""))) })}
              >
                <option value="">Дараа хуваарилна</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id} disabled={busy[j].includes(t.id)}>
                    {t.full_name}
                    {busy[j].includes(t.id) ? ", завгүй" : ""}
                  </option>
                ))}
              </Select>
            </Field>
          );
        })}
      </div>
      {row.weekdays.length ? null : <p className="mt-2 text-[13px] text-negative">Хичээллэх гарагаа сонгоно уу.</p>}
    </li>
  );
}
