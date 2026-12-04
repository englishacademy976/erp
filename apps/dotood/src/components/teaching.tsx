import { fullName, homeworkSkillLabels, weekdayShort } from "@eam/db";
import { Badge, cn, EmptyState, focusRing, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import type { HomeworkRow } from "@/lib/data/teaching";
import { initials } from "@/lib/initials";
import { whenLabel } from "@/lib/when";

// Pieces the teacher's screens share: a student with their initials, small meters, and the homework table.

type Person = { first_name: string; last_name: string };

/** A student in a list: initials, full name (opens their card) and one line of detail. */
export function StudentCell({ id, person, detail }: { id: string; person: Person; detail?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-[12px] font-semibold text-ink-muted">
        {initials(`${person.last_name} ${person.first_name}`)}
      </span>
      <div className="min-w-0 leading-tight">
        <Link href={`/students/${id}`} className={cn("block truncate rounded font-medium text-ink hover:text-accent-strong", focusRing)}>
          {fullName(person)}
        </Link>
        {detail ? <span className="tabular mt-0.5 block truncate text-[12px] text-ink-muted">{detail}</span> : null}
      </div>
    </div>
  );
}

/** A share as a short bar with its figure. `low` turns it red: the student needs attention. */
export function Meter({ value, max, label, low = false, className }: { value: number; max: number; label?: ReactNode; low?: boolean; className?: string }) {
  const share = max > 0 ? Math.min(value / max, 1) : 0;
  return (
    <div className={cn("flex min-w-28 items-center gap-2.5", className)}>
      <span aria-hidden className="h-1.5 flex-1 rounded-full bg-sunken">
        <span className={cn("block h-full rounded-full", low ? "bg-negative" : "bg-accent")} style={{ width: `${share * 100}%` }} />
      </span>
      <span className={cn("tabular min-w-9 text-right text-[13px] whitespace-nowrap", low ? "font-medium text-negative" : "text-ink")}>
        {label ?? `${value}/${max}`}
      </span>
    </div>
  );
}

/** Under 70% attendance, after a few lessons: worth a word with the student or their family. */
export const lowAttendance = (s: { lessons: number; attended: number }) => s.lessons >= 4 && s.attended / s.lessons < 0.7;

/** The last seven days of daily words, oldest first; a filled square is a finished day. `weekday` is today's (1 = Monday). */
export function WeekSquares({ week, weekday }: { week: boolean[]; weekday: number }) {
  const done = week.filter(Boolean).length;
  return (
    <span role="img" aria-label={`Сүүлийн 7 хоногт ${done} өдөр үгээ цээжилсэн`} className="inline-flex gap-1">
      {week.map((on, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "grid size-6 place-items-center rounded-md text-[11px] font-medium",
            on ? "bg-accent text-white" : "bg-sunken text-ink-muted",
            i === 6 && !on && "outline-1 -outline-offset-1 outline-line-strong",
          )}
        >
          {weekdayShort[((weekday - 1 - (6 - i) + 7) % 7) + 1]}
        </span>
      ))}
    </span>
  );
}

/** Homework with its deadline and how many have handed it in. `showClass`: the list mixes several classes. */
export function HomeworkTable({ rows, now, showClass = false, empty }: { rows: HomeworkRow[]; now: number; showClass?: boolean; empty: ReactNode }) {
  if (!rows.length) return empty;
  return (
    <Table>
      <THead>
        <TR>
          <TH>Даалгавар</TH>
          {showClass ? <TH>Анги</TH> : null}
          <TH>Хугацаа</TH>
          <TH>Илгээсэн</TH>
          <TH className="text-right">Шалгах</TH>
        </TR>
      </THead>
      <TBody>
        {rows.map((h) => {
          const open = Date.parse(h.due_at) > now;
          return (
            <TR key={h.id} className="hover:bg-paper">
              <TD className="max-w-80 py-2.5">
                <Link href={`/teacher/homework/${h.id}`} className={cn("block truncate rounded font-medium hover:text-accent-strong", focusRing)}>
                  {h.title}
                </Link>
                <span className="text-[12px] text-ink-muted">{homeworkSkillLabels[h.skill]}</span>
              </TD>
              {showClass ? <TD className="tabular whitespace-nowrap">{h.group_code}</TD> : null}
              <TD className={cn("tabular whitespace-nowrap", open ? "text-ink" : "text-ink-muted")}>{whenLabel(h.due_at, now)}</TD>
              <TD>
                <Meter value={h.submitted} max={h.students} />
              </TD>
              <TD className="text-right">{h.to_review ? <Badge tone="blue">{h.to_review} шалгах</Badge> : <span className="text-ink-muted">—</span>}</TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}

export function NoHomework({ action }: { action?: ReactNode }) {
  return (
    <EmptyState title="Даалгавар алга" action={action}>
      Өгсөн даалгавар, хэн илгээсэн нь энд харагдана.
    </EmptyState>
  );
}
