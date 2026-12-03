"use client";

import { formatDayMonth } from "@eam/db";
import { cn } from "@eam/ui";
import { useOptimistic, useTransition } from "react";
import { setTaskDone } from "@/app/(staff)/tasks/actions";

type Task = { id: string; title: string; due_date: string | null; done: boolean };

/** A checklist. Ticking a box saves at once and shows the change immediately, before the server answers. */
export function TaskList({ tasks, empty, showDue = false, today }: { tasks: Task[]; empty: string; showDue?: boolean; today?: string }) {
  const [items, setItem] = useOptimistic(tasks, (state, change: { id: string; done: boolean }) =>
    state.map((t) => (t.id === change.id ? { ...t, done: change.done } : t)),
  );
  const [, startTransition] = useTransition();

  if (!items.length) return <p className="text-[14px] text-ink-muted">{empty}</p>;
  return (
    <ul className="flex flex-col gap-3.5">
      {items.map((t) => {
        const overdue = !t.done && today && t.due_date && t.due_date < today;
        return (
          <li key={t.id}>
            <label className="flex cursor-pointer items-start gap-3 text-[15px] leading-snug">
              <input
                type="checkbox"
                checked={t.done}
                onChange={(event) => {
                  const done = event.target.checked;
                  startTransition(async () => {
                    setItem({ id: t.id, done });
                    await setTaskDone(t.id, done);
                  });
                }}
                className="mt-0.5 size-[18px] shrink-0 cursor-pointer rounded border-line-strong accent-accent"
              />
              <span className="min-w-0">
                <span className={cn(t.done ? "text-ink-faint line-through" : "text-ink")}>{t.title}</span>
                {showDue && t.due_date ? (
                  <span className={cn("ml-2 text-[13px] whitespace-nowrap", overdue ? "text-negative" : "text-ink-faint")}>
                    {overdue ? "хоцорсон, " : ""}
                    {formatDayMonth(t.due_date)}
                  </span>
                ) : null}
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
