"use client";

import { Field, Input, Select } from "@eam/ui";
import { useState } from "react";
import { WeekdayPicker } from "@/components/weekday-picker";
import { LESSON_LENGTHS, minutesBetween, timeAfter } from "@/lib/clashes";

/** A class's name, days and time, for its teacher and the office. */
export function ClassFields({ code, weekdays, start, end }: { code: string; weekdays: number[]; start: string; end: string }) {
  const [days, setDays] = useState(weekdays);
  const [from, setFrom] = useState(start.slice(0, 5));
  const [minutes, setMinutes] = useState(minutesBetween(start, end));
  return (
    <>
      <Field label="Ангийн нэр" htmlFor="class-code">
        <Input id="class-code" name="code" required maxLength={40} defaultValue={code} />
      </Field>
      <input type="hidden" name="weekdays" value={JSON.stringify(days)} />
      <WeekdayPicker value={days} onChange={setDays} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Эхлэх цаг" htmlFor="class-start">
          <Input id="class-start" name="start_time" type="time" required step={300} value={from} onChange={(e) => setFrom(e.target.value || from)} />
        </Field>
        <Field label="Нэг хичээл" htmlFor="class-minutes" hint={`${timeAfter(from, minutes)} хүртэл`}>
          <Select id="class-minutes" name="minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {[...new Set([...LESSON_LENGTHS, minutes])]
              .toSorted((a, b) => a - b)
              .map((m) => (
                <option key={m} value={m}>
                  {m} мин
                </option>
              ))}
          </Select>
        </Field>
      </div>
    </>
  );
}
