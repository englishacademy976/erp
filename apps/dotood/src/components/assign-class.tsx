"use client";

import { cn, Select } from "@eam/ui";
import { startTransition, useActionState } from "react";
import type { ActionState } from "@/lib/forms";

type Option = { id: string; name: string };

/** A class's teacher and room, saved as soon as either is chosen. Whoever is taken at that time cannot be chosen. */
export function AssignClass({
  action,
  code,
  teacherId,
  roomId,
  teachers,
  rooms,
  busyTeachers,
  busyRooms,
}: {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  code: string;
  teacherId: string | null;
  roomId: string | null;
  teachers: Option[];
  rooms: Option[];
  busyTeachers: string[];
  busyRooms: string[];
}) {
  const [state, save, pending] = useActionState(action, {});
  const fields = [
    { name: "teacher_id", label: "Багш", value: teacherId, empty: "Багш хуваарилах", options: teachers, busy: busyTeachers },
    { name: "room_id", label: "Танхим", value: roomId, empty: "Танхим", options: rooms, busy: busyRooms },
  ];
  return (
    <form className="contents">
      {fields.map((field) => (
        <Select
          // After a save the page brings the new value; a refused choice goes back to the old one.
          key={`${field.name}-${field.value}-${state.error}`}
          name={field.name}
          aria-label={`${code}: ${field.label}`}
          defaultValue={field.value ?? ""}
          disabled={pending}
          onChange={(event) => {
            const form = event.currentTarget.form;
            if (form) startTransition(() => save(new FormData(form)));
          }}
          className={cn("h-9 text-[13px]", field.name === "teacher_id" && !field.value && "border-warning/50 bg-warning-soft text-warning")}
        >
          <option value="">{field.empty}</option>
          {field.options.map((o) => (
            <option key={o.id} value={o.id} disabled={o.id !== field.value && field.busy.includes(o.id)}>
              {o.name}
              {o.id !== field.value && field.busy.includes(o.id) ? ", завгүй" : ""}
            </option>
          ))}
        </Select>
      ))}
      <p aria-live="polite" className={cn("col-span-full text-[12px] text-negative", !state.error && "hidden")}>
        {state.error}
      </p>
    </form>
  );
}
