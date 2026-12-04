import { formatTime, weekdayShort } from "@eam/db";
import { Badge, cn, focusRing } from "@eam/ui";
import Link from "next/link";
import { classMark, classTone } from "@/components/class-tone";
import { Meter } from "@/components/teaching";
import type { TeacherClass } from "@/lib/data/teaching";
import { whenLabel } from "@/lib/when";

/** One of the teacher's classes: when it meets, how far the course is, and what is waiting for them. `index`: its place in their list. */
export function ClassCard({ c, index, now }: { c: TeacherClass; index: number; now: number }) {
  return (
    <li className="relative flex flex-col rounded-xl bg-surface p-5 shadow-(--shadow-card) transition-shadow hover:shadow-lg">
      <div className="flex items-center gap-4">
        <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-button text-[18px] font-semibold", classTone(index).tile)}>
          {classMark(c.code)}
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <h3>
            {/* The whole card opens the class; the links inside it stay on top. */}
            <Link
              href={`/teacher/classes/${c.id}`}
              className={cn("block truncate text-[17px] font-semibold after:absolute after:inset-0 after:rounded-xl", focusRing)}
            >
              {c.code}
            </Link>
          </h3>
          <p className="mt-1 truncate text-[13px] text-ink-muted">{c.course_name}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[13px]">
        <dt className="text-ink-muted">Сурагч</dt>
        <dd className="tabular text-right">{c.students}</dd>
        <dt className="text-ink-muted">Хуваарь</dt>
        <dd className="tabular truncate text-right">
          {c.weekdays.map((d) => weekdayShort[d]).join(", ")} {formatTime(c.start_time)}
        </dd>
        <dt className="text-ink-muted">Дараагийн хичээл</dt>
        <dd className="tabular truncate text-right">{c.next_lesson_at ? whenLabel(c.next_lesson_at, now) : "Товлоогүй"}</dd>
      </dl>
      <div className="mt-4 flex items-center gap-3 text-[13px]">
        <span className="text-ink-muted">Хичээл</span>
        <Meter value={c.lessons_done} max={c.lessons_total} className="flex-1" />
      </div>
      {c.to_review || c.unmarked_lessons ? (
        <div className="relative mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
          {c.to_review ? (
            <Link href={`/teacher/classes/${c.id}/homework`} className={cn("rounded-full", focusRing)}>
              <Badge tone="green">{c.to_review} даалгавар шалгах</Badge>
            </Link>
          ) : null}
          {c.unmarked_lessons ? (
            <Link href={`/teacher/classes/${c.id}/lessons`} className={cn("rounded-full", focusRing)}>
              <Badge tone="red">{c.unmarked_lessons} хичээлийн ирц бүртгээгүй</Badge>
            </Link>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
