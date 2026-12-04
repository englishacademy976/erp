import { ubDate, ubParts, weekdayShort } from "@eam/db";
import { cn } from "@eam/ui";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { getClassLessons, getClassProgress, getClassWordPlan, getTeacherHomework, type TeacherClass } from "@/lib/data/teaching";

/** How many students did something, out of how many: a day's words, a homework or a lesson. */
type Point = { label: string; value: number; of: number };

const monthDay = (instant: string) => ubDate(instant).slice(5).replace("-", "/");

/**
 * The chosen class in three cards that read alike: daily words, homework and attendance. Each says how many students did the
 * latest one, over the few before it.
 */
export async function ClassFigures({ c }: { c: TeacherClass }) {
  const [students, plan, homework, lessons] = await Promise.all([
    getClassProgress(c.id),
    getClassWordPlan(c.id),
    c.is_own ? getTeacherHomework(c.id) : [],
    getClassLessons(c.id),
  ]);
  const weekday = ubParts(new Date().getTime()).weekday;
  const base = `/teacher/classes/${c.id}`;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <Figure
        title="Үг цээжлэлт"
        href={`${base}/words`}
        label="сурагч өнөөдрийн үгээ дуусгасан"
        points={
          plan
            ? Array.from({ length: 7 }, (_, i) => ({
                label: weekdayShort[((weekday - 1 - (6 - i) + 7) % 7) + 1] ?? "",
                value: students.filter((s) => s.word_week[i]).length,
                of: students.length,
              }))
            : []
        }
        empty="Энэ хөтөлбөрт өдрийн үг байхгүй. Үгийн санг сургалтын алба холбоно."
      />
      <Figure
        title="Гэрийн даалгавар"
        href={`${base}/homework`}
        label="сурагч сүүлийн даалгавраа илгээсэн"
        points={homework
          .slice(0, 6)
          .toReversed()
          .map((h) => ({ label: monthDay(h.due_at), value: h.submitted, of: h.students }))}
        empty={c.is_own ? "Даалгавар өгөхөд хэд нь илгээснийг эндээс харна." : "Энэ ангийн даалгаврыг үндсэн багш нь өгдөг."}
      />
      <Figure
        title="Ирц"
        href={`${base}/lessons`}
        label="сурагч сүүлийн хичээлд ирсэн"
        points={lessons
          .filter((l) => l.marked > 0)
          .slice(-6)
          .map((l) => ({ label: monthDay(l.starts_at), value: l.attended, of: l.marked }))}
        empty="Ирц бүртгэхэд энд гарна."
      />
    </div>
  );
}

function Figure({ title, href, label, points, empty }: { title: string; href: string; label: string; points: Point[]; empty: string }) {
  const last = points.at(-1);
  return (
    <section className="group relative rounded-xl border border-line bg-surface p-6 shadow-(--shadow-card) transition-colors hover:border-line-strong">
      <h3 className="flex items-center justify-between gap-3 text-[17px] font-semibold">
        <Link
          href={href}
          className={cn(
            "after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none",
            "focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent",
          )}
        >
          {title}
        </Link>
        <ChevronRight aria-hidden className="size-5 text-ink-muted transition-transform group-hover:translate-x-0.5" />
      </h3>
      {last ? (
        // On a tablet the cards are wide and stand under each other, so the columns move beside the figure.
        <div className="mt-3 gap-6 sm:max-lg:grid sm:max-lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] sm:max-lg:items-end">
          <p className="flex items-center gap-3 sm:max-lg:self-start">
            <span className="tabular text-[32px] leading-10 font-semibold tracking-[-0.02em]">
              {last.value}
              <span className="text-[20px] font-medium text-ink-muted">/{last.of}</span>
            </span>
            <span className="max-w-44 text-[14px] leading-snug text-balance text-ink-muted">{label}</span>
          </p>
          <Columns points={points} />
        </div>
      ) : (
        <p className="grid h-44 place-items-center px-4 text-center text-[14px] leading-relaxed text-balance text-ink-muted">{empty}</p>
      )}
    </section>
  );
}

/** A column for each time, filled as far as the class got; the latest, which the figure above repeats, is the strong one. */
function Columns({ points }: { points: Point[] }) {
  return (
    <ol className="tabular mt-5 grid auto-cols-fr grid-flow-col gap-2 text-center text-[13px] sm:max-lg:mt-0">
      {points.map((p, i) => {
        const latest = i === points.length - 1;
        return (
          <li key={i}>
            <span className="sr-only">{p.label}: </span>
            <span className={latest ? "font-semibold text-ink" : "text-ink-muted"}>{p.value}</span>
            <span aria-hidden className="mx-auto mt-1.5 flex h-16 max-w-9 items-end overflow-hidden rounded-md bg-sunken">
              <span className={cn("w-full rounded-md", latest ? "bg-accent" : "bg-accent/35")} style={{ height: `${p.of ? (p.value / p.of) * 100 : 0}%` }} />
            </span>
            <span aria-hidden className={cn("mt-2 block text-[12px]", latest ? "font-semibold text-ink" : "text-ink-muted")}>
              {p.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
