"use client";

import { addDays, formatMNT, groupStatusLabels, options, weekdayLabels } from "@eam/db";
import { Field, Input, Select } from "@eam/ui";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import type { ActionState } from "@/lib/forms";

type Course = { id: string; code: string; name: string; total_sessions: number; session_minutes: number; price: number };
type Option = { id: string; name: string };

const toMinutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * New class form. Picking a course, start date, weekdays and start time fills in the code, end date and end time
 * from the course length; every suggested value can still be edited before saving.
 */
export function GroupForm({
  action,
  courses,
  teachers,
  rooms,
  branches,
  today,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  courses: Course[];
  teachers: Option[];
  rooms: (Option & { branch: string })[];
  branches: Option[];
  today: string;
}) {
  const [courseId, setCourseId] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [weekdays, setWeekdays] = useState<number[]>([1, 3, 5]);
  const [startTime, setStartTime] = useState("18:00");
  const course = courses.find((c) => c.id === courseId);

  const suggestedCode = course ? `${course.code}-${startDate.slice(2, 4)}${startDate.slice(5, 7)}` : "";
  const weeks = course && weekdays.length ? Math.ceil(course.total_sessions / weekdays.length) : 0;
  const suggestedEnd = weeks ? addDays(startDate, weeks * 7 - 1) : "";
  const suggestedEndTime = course ? toTime(toMinutes(startTime) + course.session_minutes) : "";

  return (
    <ActionForm action={action} submitLabel="Анги нээх, хуваарь үүсгэх" footerClassName="border-t border-line pt-4">
      <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
        <Field label="Хөтөлбөр" htmlFor="course_id" className="sm:col-span-2">
          <Select id="course_id" name="course_id" required value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="" disabled>
              Хөтөлбөр сонгох
            </option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.total_sessions} хичээл, {formatMNT(c.price)})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Ангийн код" htmlFor="code" hint="Хөтөлбөрийн код болон эхлэх сараар санал болгоно">
          <Input id="code" name="code" required key={suggestedCode} defaultValue={suggestedCode} />
        </Field>
        <Field label="Багш" htmlFor="teacher_id">
          <Select id="teacher_id" name="teacher_id" defaultValue="">
            <option value="">Дараа томилно</option>
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Салбар" htmlFor="branch_id">
          <Select id="branch_id" name="branch_id" defaultValue={branches[0]?.id}>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Танхим" htmlFor="room_id">
          <Select id="room_id" name="room_id" defaultValue="">
            <option value="">Дараа сонгоно</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.branch})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Эхлэх огноо" htmlFor="start_date">
          <Input id="start_date" name="start_date" type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field label="Дуусах огноо" htmlFor="end_date" hint={weeks ? `${weeks} долоо хоног` : "Хөтөлбөрийн хичээлийн тооноос тооцно"}>
          <Input id="end_date" name="end_date" type="date" required key={suggestedEnd} defaultValue={suggestedEnd} />
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className="mb-1.5 text-[13px] font-medium text-ink">Хичээллэх гараг</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 7].map((d) => (
              <label
                key={d}
                className="flex h-9 cursor-pointer items-center gap-2 rounded-md border border-line-strong px-3 text-sm has-checked:border-accent has-checked:bg-accent-soft has-checked:text-accent"
              >
                <input
                  type="checkbox"
                  name="weekdays"
                  value={d}
                  checked={weekdays.includes(d)}
                  onChange={(e) => setWeekdays((prev) => (e.target.checked ? [...prev, d].toSorted() : prev.filter((x) => x !== d)))}
                  className="accent-accent"
                />
                {weekdayLabels[d]}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Эхлэх цаг" htmlFor="start_time">
          <Input id="start_time" name="start_time" type="time" required step={300} value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </Field>
        <Field label="Дуусах цаг" htmlFor="end_time" hint={course ? `${course.session_minutes} минутын хичээл` : undefined}>
          <Input id="end_time" name="end_time" type="time" required step={300} key={suggestedEndTime} defaultValue={suggestedEndTime} />
        </Field>
        <Field label="Суудлын тоо" htmlFor="capacity">
          <Input id="capacity" name="capacity" type="number" min={1} max={60} required defaultValue={14} />
        </Field>
        <Field label="Төлөв" htmlFor="status">
          <Select id="status" name="status" defaultValue="planned">
            {options(groupStatusLabels).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </ActionForm>
  );
}
