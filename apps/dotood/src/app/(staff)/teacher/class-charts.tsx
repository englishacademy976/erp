import { ubDate, ubParts, weekdayShort } from "@eam/db";
import { cn, focusRing, Panel } from "@eam/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { TEACHER_COLORS } from "@/components/charts/format";
import { TrendChart } from "@/components/charts/lazy";
import {
  getClassLessons,
  getClassProgress,
  getClassWordPlan,
  getTeacherHomework,
  type ClassLesson,
  type ClassStudent,
  type HomeworkRow,
  type TeacherClass,
} from "@/lib/data/teaching";

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** The share of the class that finished its daily words, on each of the last seven days. */
export function WordWeek({ students }: { students: ClassStudent[] }) {
  const weekday = ubParts(new Date().getTime()).weekday;
  const data = Array.from({ length: 7 }, (_, i) => ({
    day: weekdayShort[((weekday - 1 - (6 - i) + 7) % 7) + 1],
    share: percent(students.filter((s) => s.word_week[i]).length, students.length),
  }));
  return (
    <TrendChart
      data={data}
      xKey="day"
      series={[{ key: "share", label: "дуусгасан", color: TEACHER_COLORS[0] }]}
      format="percent"
      height={160}
      domain={[0, 100]}
    />
  );
}

/** Three charts of one class: its latest homework, today's words, and attendance. */
export async function ClassCharts({ c }: { c: TeacherClass }) {
  const [students, plan, homework, lessons] = await Promise.all([
    getClassProgress(c.id),
    getClassWordPlan(c.id),
    c.is_own ? getTeacherHomework(c.id) : [],
    getClassLessons(c.id),
  ]);
  if (!students.length) return null;
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-4">
      <Panel title="Сүүлийн даалгаврууд" description={`${c.code}, илгээсэн сурагчийн хувь`} className="md:col-span-2">
        <HomeworkBars rows={homework.slice(0, 5).toReversed()} />
      </Panel>
      <Panel title="Өнөөдрийн үг" description={plan ? `${plan.day_no}-р өдөр, ${plan.words_per_day} үг` : undefined}>
        {plan ? <WordsToday students={students} /> : <Nothing>Өдрийн үг байхгүй.</Nothing>}
      </Panel>
      <Panel title="Ирц" description="Сүүлийн хичээлүүд">
        <Attendance lessons={lessons} />
      </Panel>
    </div>
  );
}

const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="grid h-52 place-items-center px-4 text-center text-[13px] text-ink-muted">{children}</p>
);

/** One column for each of the latest homeworks: the share of students who handed it in. */
function HomeworkBars({ rows }: { rows: HomeworkRow[] }) {
  if (!rows.length) return <Nothing>Даалгавар өгөхөд хэд нь илгээснийг эндээс харна.</Nothing>;
  return (
    <div>
      <ul className="mb-7 flex flex-wrap gap-x-5 gap-y-1.5 text-[13px]">
        {rows.map((h, i) => (
          <li key={h.id} className="flex min-w-0 items-center gap-2">
            <span aria-hidden className="size-3 shrink-0 rounded-[3px]" style={{ background: TEACHER_COLORS[i] }} />
            <Link href={`/teacher/homework/${h.id}`} className={cn("max-w-44 truncate rounded hover:text-accent-strong", focusRing)}>
              {h.title}
            </Link>
          </li>
        ))}
      </ul>
      <div className="relative h-44" aria-hidden>
        {[100, 50, 0].map((tick) => (
          <span key={tick} className="absolute inset-x-0 flex translate-y-1/2 items-center gap-3 text-[12px] text-ink-muted" style={{ bottom: `${tick}%` }}>
            <span className="tabular w-9 text-right">{tick}%</span>
            <span className="h-px flex-1 bg-line" />
          </span>
        ))}
        <span className="absolute inset-y-0 right-0 left-12 grid auto-cols-fr grid-flow-col items-end justify-items-center">
          {rows.map((h, i) => {
            const share = percent(h.submitted, h.students);
            return (
              <span key={h.id} className="relative w-7 rounded-t sm:w-9" style={{ height: `${share}%`, background: TEACHER_COLORS[i] }}>
                <span className="tabular absolute -inset-x-2 -top-5 text-center text-[12px] font-semibold">{share}%</span>
              </span>
            );
          })}
        </span>
      </div>
      <div className="mt-3 ml-12 grid auto-cols-fr grid-flow-col">
        {rows.map((h) => (
          <span key={h.id} className="tabular text-center text-[12px] text-ink-muted">
            <span className="sr-only">
              {h.title}: {h.submitted}/{h.students}, хугацаа{" "}
            </span>
            {ubDate(h.due_at).slice(5).replace("-", "/")}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Today's words: who finished them, who has begun, who has not. */
function WordsToday({ students }: { students: ClassStudent[] }) {
  const done = students.filter((s) => s.word_week[6]).length;
  const begun = students.filter((s) => !s.word_week[6] && s.words_today > 0).length;
  const parts = [
    { label: "Дуусгасан", value: done, color: TEACHER_COLORS[0] },
    { label: "Эхэлсэн", value: begun, color: TEACHER_COLORS[3] },
    { label: "Эхлээгүй", value: students.length - done - begun, color: "var(--color-line-strong)" },
  ];
  // The ring's length is 100, so a part's length is its share; each leaves a gap of one before the next.
  const slices = parts.filter((p) => p.value).map((p) => ({ ...p, share: (p.value / students.length) * 100 }));
  return (
    <div className="flex flex-col items-center">
      <div className="relative size-40">
        <svg viewBox="0 0 40 40" className="size-full -rotate-90" aria-hidden>
          {slices.map((p, i) => (
            <circle
              key={p.label}
              cx="20"
              cy="20"
              r="15.9155"
              fill="none"
              stroke={p.color}
              strokeWidth="5.5"
              strokeDasharray={`${slices.length > 1 ? Math.max(p.share - 1, 0.5) : 100} 100`}
              strokeDashoffset={-slices.slice(0, i).reduce((sum, before) => sum + before.share, 0)}
            />
          ))}
        </svg>
        <p className="tabular absolute inset-0 grid place-items-center text-[24px] font-semibold">
          {done}/{students.length}
        </p>
      </div>
      <dl className="mt-5 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-[13px]">
        {parts.map((p) => (
          <div key={p.label} className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-full" style={{ background: p.color }} />
            <dt>{p.label}</dt>
            <dd className="tabular font-semibold">{p.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Attendance({ lessons }: { lessons: ClassLesson[] }) {
  const marked = lessons.filter((l) => l.marked > 0).slice(-8);
  const last = marked.at(-1);
  if (!last) return <Nothing>Ирц бүртгэхэд энд гарна.</Nothing>;
  return (
    <div>
      <p className="mb-5 text-center text-[14px] font-medium text-accent-strong">
        Сүүлийн хичээлд {last.attended}/{last.marked} ирсэн
      </p>
      <div className="h-44 overflow-hidden">
        <TrendChart
          data={marked.map((l) => ({ day: ubDate(l.starts_at), share: percent(l.attended, l.marked) }))}
          xKey="day"
          xFormat="day"
          series={[{ key: "share", label: "ирсэн", color: TEACHER_COLORS[0] }]}
          format="percent"
          height={176}
          domain={[0, 100]}
          points
        />
      </div>
    </div>
  );
}
