"use client";

import { attendanceLabels, type Enums } from "@eam/db";
import { Button, cn, Field, Input } from "@eam/ui";
import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import type { ActionState } from "@/lib/forms";

type Status = Enums<"attendance_status">;
type Student = { id: string; code: string; first_name: string; last_name: string };

const STATUSES: Status[] = ["present", "late", "absent", "excused"];
const ACTIVE: Record<Status, string> = {
  present: "has-checked:border-positive has-checked:bg-positive-soft has-checked:text-positive",
  late: "has-checked:border-warning has-checked:bg-warning-soft has-checked:text-warning",
  absent: "has-checked:border-negative has-checked:bg-negative-soft has-checked:text-negative",
  excused: "has-checked:border-ink-faint has-checked:bg-sunken has-checked:text-ink",
};

/** The register for one lesson. Everyone starts as present (or as previously marked); tap to change. */
export function AttendanceSheet({
  action,
  students,
  initial,
  topic,
  alreadySaved,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  students: Student[];
  initial: Record<string, Status>;
  topic: string | null;
  alreadySaved: boolean;
}) {
  const [marks, setMarks] = useState<Record<string, Status>>(() => Object.fromEntries(students.map((s) => [s.id, initial[s.id] ?? "present"])));
  const counts = STATUSES.map((st) => ({ st, n: Object.values(marks).filter((m) => m === st).length }));

  return (
    <ActionForm action={action} submitLabel={alreadySaved ? "Ирц шинэчлэх" : "Ирц хадгалах"} footerClassName="border-t border-line pt-4">
      <Field label="Хичээлийн сэдэв" htmlFor="topic">
        <Input id="topic" name="topic" defaultValue={topic ?? ""} placeholder="Жишээ: Writing Task 2, opinion essay" />
      </Field>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-muted">
          {counts
            .filter((c) => c.n)
            .map((c) => `${attendanceLabels[c.st]} ${c.n}`)
            .join(", ") || "Суралцагч алга"}
        </p>
        <Button variant="ghost" size="sm" onClick={() => setMarks(Object.fromEntries(students.map((s) => [s.id, "present" as Status])))}>
          Бүгдийг ирсэн болгох
        </Button>
      </div>
      <ul className="divide-y divide-line rounded-md border border-line">
        {students.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">
                {s.last_name} {s.first_name}
              </span>
              <span className="tabular block text-xs text-ink-muted">{s.code}</span>
            </span>
            <fieldset className="flex flex-wrap gap-1.5">
              <legend className="sr-only">
                {s.last_name} {s.first_name}: ирц
              </legend>
              {STATUSES.map((st) => (
                <label
                  key={st}
                  className={cn(
                    "flex h-8 cursor-pointer items-center rounded-md border border-line-strong px-2.5 text-[13px] text-ink-muted select-none",
                    "has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent",
                    ACTIVE[st],
                  )}
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`att:${s.id}`}
                    value={st}
                    checked={marks[s.id] === st}
                    onChange={() => setMarks((m) => ({ ...m, [s.id]: st }))}
                  />
                  {attendanceLabels[st]}
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ul>
    </ActionForm>
  );
}
