"use client";

import { cn, Select } from "@eam/ui";
import { startTransition, useActionState } from "react";
import type { ActionState } from "@/lib/forms";

/** The teacher of a class's stage, saved as soon as one is chosen. Whoever is in class at that time cannot be chosen. */
export function AssignTeacher({
  action,
  label,
  teacherId,
  teachers,
  busy,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  label: string;
  teacherId: string | null;
  teachers: { id: string; name: string }[];
  busy: string[];
}) {
  const [state, save, pending] = useActionState(action, {});
  return (
    <form>
      <Select
        // After a save the page brings the new value; a refused choice goes back to the old one.
        key={`${teacherId}-${state.error}`}
        name="teacher_id"
        aria-label={label}
        defaultValue={teacherId ?? ""}
        disabled={pending}
        onChange={(event) => {
          const form = event.currentTarget.form;
          if (form) startTransition(() => save(new FormData(form)));
        }}
        className={cn("h-9 text-[13px]", !teacherId && "border-warning/50 bg-warning-soft text-warning")}
      >
        <option value="">Багш хуваарилах</option>
        {teachers.map((t) => {
          const taken = t.id !== teacherId && busy.includes(t.id);
          return (
            <option key={t.id} value={t.id} disabled={taken}>
              {t.name}
              {taken ? ", завгүй" : ""}
            </option>
          );
        })}
      </Select>
      <p aria-live="polite" className={cn("mt-1 text-[12px] text-negative", !state.error && "hidden")}>
        {state.error}
      </p>
    </form>
  );
}
