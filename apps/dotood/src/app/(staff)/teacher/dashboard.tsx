import { formatTime } from "@eam/db";
import { buttonClasses, cn, focusRing } from "@eam/ui";
import { Check, ClipboardCheck, GraduationCap, Plus, UsersRound, type LucideIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import graduates from "@/assets/graduates.svg";
import { BodySkeleton } from "@/components/page-header";
import { requireUser } from "@/lib/auth";
import { getDaySessions, type DaySession } from "@/lib/data/dashboard";
import { getTeacherClasses, type TeacherClass } from "@/lib/data/teaching";
import type { SearchParams } from "@/lib/data/util";
import { whenLabel } from "@/lib/when";
import { DeniedNotice } from "@/views/home";
import { ClassDesk } from "./class-desk";

/**
 * 5. The teacher's home, after the client's third reference: today's lessons on a banner, then one class at a time (`?class=`)
 * with its daily words, homework, students and attendance.
 */
export function TeacherDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <div className="flex flex-col gap-8 max-md:pt-4">
      <Suspense fallback={null}>
        <DeniedNotice searchParams={searchParams} />
      </Suspense>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Suspense fallback={<BodySkeleton height={236} />}>
          <Welcome />
        </Suspense>
        <Suspense fallback={<BodySkeleton height={236} />}>
          <NextStep />
        </Suspense>
      </div>
      <Suspense fallback={<BodySkeleton height={900} />}>
        <ClassDesk searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

const sum = (classes: TeacherClass[], pick: (c: TeacherClass) => number) => classes.reduce((total, c) => total + pick(c), 0);

/** The banner: a greeting, what today holds, and today's registers (on a day off, the teacher's classes and students). */
async function Welcome() {
  const user = await requireUser();
  const [{ sessions }, classes] = await Promise.all([getDaySessions(undefined, user.teacherId ?? undefined), getTeacherClasses()]);
  const now = new Date().getTime();
  const lessons = user.teacherId ? sessions.filter((s) => s.status !== "cancelled") : [];
  // The registers still to take come first; the timetable has the rest.
  const shown = lessons.toSorted((a, b) => Number(a.status === "completed") - Number(b.status === "completed")).slice(0, 2);

  return (
    <section className="relative flex min-h-59 items-center overflow-hidden rounded-xl bg-teal text-white">
      <div className="relative z-10 min-w-0 flex-1 p-6 sm:p-8 lg:pr-80">
        <h1 className="text-[22px] leading-tight font-bold tracking-[-0.01em] text-balance sm:text-[26px]">Сайн байна&nbsp;уу, {user.fullName}!</h1>
        <p className="mt-2 text-[15px] text-balance">{today(lessons, classes, now)}</p>
        <ul className="mt-7 flex flex-wrap gap-x-8 gap-y-4">
          {shown.length ? (
            shown.map((s) => {
              const done = s.status === "completed";
              const started = Date.parse(s.starts_at) <= now;
              return (
                <Chip
                  key={s.id}
                  href={`/sessions/${s.id}`}
                  icon={done ? Check : ClipboardCheck}
                  tone={done ? "bg-teal-ink text-white" : started ? "bg-rose text-white" : "bg-sun text-ink"}
                  title={`${formatTime(s.starts_at)} ${s.groups?.code ?? ""}`}
                  note={done ? "Ирц бүртгэсэн" : "Ирц бүртгэх"}
                />
              );
            })
          ) : (
            <>
              <Chip href="/students" icon={GraduationCap} tone="bg-rose text-white" title="Сурагч" note={sum(classes, (c) => c.students)} />
              <Chip href="/teacher/classes" icon={UsersRound} tone="bg-sun text-ink" title="Анги" note={classes.length} />
            </>
          )}
        </ul>
      </div>
      <Image src={graduates} alt="" unoptimized loading="eager" className="absolute right-6 bottom-0 hidden h-56 w-auto lg:block" />
    </section>
  );
}

function today(lessons: DaySession[], classes: TeacherClass[], now: number) {
  if (lessons.length) {
    const next = lessons.find((s) => Date.parse(s.ends_at) > now);
    if (!next) return `Өнөөдрийн ${lessons.length} хичээл дууссан.`;
    if (Date.parse(next.starts_at) <= now) return `${next.groups?.code} ангийн хичээл явагдаж байна.`;
    return `Өнөөдөр ${lessons.length} хичээлтэй. Дараагийнх: ${formatTime(next.starts_at)}, ${next.groups?.code}.`;
  }
  if (!classes.length) return "Эхний ангиа нээж, хичээлийн хуваариа оруулаарай.";
  const next = classes.flatMap((c) => (c.next_lesson_at ? [{ at: c.next_lesson_at, code: c.code }] : [])).toSorted((a, b) => a.at.localeCompare(b.at))[0];
  return next ? `Өнөөдөр хичээлгүй. Дараагийн хичээл: ${next.code}, ${whenLabel(next.at, now)}.` : "Өнөөдөр хичээлгүй.";
}

function Chip({ href, icon: Icon, tone, title, note }: { href: string; icon: LucideIcon; tone: string; title: string; note: string | number }) {
  return (
    <li>
      <Link
        href={href}
        className="group flex items-center gap-3.5 rounded-full pr-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        <span
          aria-hidden
          className={cn("grid size-12 shrink-0 place-items-center rounded-full ring-2 ring-white transition-transform group-hover:scale-105", tone)}
        >
          <Icon className="size-6" strokeWidth={1.75} />
        </span>
        <span className="leading-tight">
          <span className="tabular block text-[16px] font-semibold">{title}</span>
          <span className="tabular mt-0.5 block text-[13px] group-hover:underline">{note}</span>
        </span>
      </Link>
    </li>
  );
}

/** Beside the banner: the one thing a teacher does most, and what waits for them. */
async function NextStep() {
  const classes = await getTeacherClasses();
  const unmarked = classes.find((c) => c.unmarked_lessons > 0);
  const own = classes.some((c) => c.is_own);
  return (
    <section className="grid items-center gap-5 sm:max-xl:grid-cols-2 xl:content-between">
      <div className="text-center">
        <h2 className="mx-auto max-w-60 text-[19px] leading-snug font-medium text-balance">
          {own ? "Ангидаа шинэ даалгавар өгөх үү?" : "Шинэ ангиа нээгээд эхлэх үү?"}
        </h2>
        <Link href={own ? "/teacher/homework/new" : "/groups/new"} className={buttonClasses({ className: "mt-5 w-full text-[15px]" })}>
          <Plus aria-hidden strokeWidth={2.5} />
          {own ? "Даалгавар өгөх" : "Анги нээх"}
        </Link>
      </div>
      <div className="grid grid-cols-2 gap-5">
        <Waiting label="Шалгах" value={sum(classes, (c) => c.to_review)} unit="даалгавар" href="/teacher/homework?show=review" />
        <Waiting
          label="Ирц дутуу"
          value={sum(classes, (c) => c.unmarked_lessons)}
          unit="хичээл"
          href={unmarked ? `/teacher/classes/${unmarked.id}/lessons` : "/schedule"}
        />
      </div>
    </section>
  );
}

function Waiting({ label, value, unit, href }: { label: string; value: number; unit: string; href: string }) {
  return (
    <Link
      href={href}
      className={cn("flex flex-col overflow-hidden rounded-xl bg-surface text-center shadow-(--shadow-card) transition-shadow hover:shadow-lg", focusRing)}
    >
      <span className="bg-accent-soft px-2 py-1.5 text-[13px] font-semibold text-accent-strong">{label}</span>
      <span className="py-3 leading-none">
        <span className="tabular block text-[34px] font-medium">{value}</span>
        <span className="mt-1.5 block text-[12px] text-ink-muted">{unit}</span>
      </span>
    </Link>
  );
}
