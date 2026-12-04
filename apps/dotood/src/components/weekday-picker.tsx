"use client";

import { weekdayShort } from "@eam/db";
import { cn } from "@eam/ui";

/** The days a class meets, as seven buttons. */
export function WeekdayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-medium text-ink">Гараг</legend>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5, 6, 7].map((day) => {
          const on = value.includes(day);
          return (
            <button
              key={day}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((d) => d !== day) : [...value, day].toSorted((a, b) => a - b))}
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
  );
}
