import { formatTime } from "@eam/db";
import { cn, focusRingInset } from "@eam/ui";
import { CalendarCheck, Check, ClipboardCheck, GraduationCap, NotebookPen, UsersRound, type LucideIcon } from "lucide-react";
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
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Suspense fallback={<BodySkeleton height={216} />}>
            <Welcome />
          </Suspense>
        </div>
        <Suspense fallback={<BodySkeleton height={216} />}>
          <Waiting />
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
    <section className="relative flex h-full min-h-54 items-center overflow-hidden rounded-xl bg-teal text-white">
      <div className="relative z-10 min-w-0 flex-1 p-6 sm:px-8 lg:pr-76">
        <h1 className="text-[24px] leading-tight font-semibold tracking-[-0.01em] text-balance sm:text-[26px]">Сайн байна&nbsp;уу, {user.fullName}!</h1>
        <p className="mt-2 text-[16px] text-balance">{today(lessons, classes, now)}</p>
        <ul className="mt-6 flex flex-wrap gap-3">
          {shown.length ? (
            shown.map((s) => {
              const done = s.status === "completed";
              return (
                <Chip
                  key={s.id}
                  href={`/sessions/${s.id}`}
                  icon={done ? Check : ClipboardCheck}
                  strong={!done && Date.parse(s.starts_at) <= now}
                  title={`${formatTime(s.starts_at)} ${s.groups?.code ?? ""}`}
                  note={done ? "Ирц бүртгэсэн" : "Ирц бүртгэх"}
                />
              );
            })
          ) : (
            <>
              <Chip href="/teacher/classes" icon={UsersRound} title={`${classes.length} анги`} note="Миний ангиуд" />
              <Chip href="/students" icon={GraduationCap} title={`${sum(classes, (c) => c.students)} сурагч`} note="Миний сурагчид" />
            </>
          )}
        </ul>
      </div>
      <Image src={graduates} alt="" unoptimized loading="eager" className="absolute right-6 bottom-0 hidden h-52 w-auto lg:block" />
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

/** A lesson on the banner. `strong`: it has begun and its register is not taken yet. */
function Chip({ href, icon: Icon, strong = false, title, note }: { href: string; icon: LucideIcon; strong?: boolean; title: string; note: string }) {
  return (
    <li>
      <Link
        href={href}
        className={cn(
          "flex items-center gap-3 rounded-lg py-2.5 pr-5 pl-3.5 leading-tight transition-colors",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
          strong ? "bg-surface text-ink hover:bg-teal-soft" : "bg-teal-ink hover:bg-teal-ink/70",
        )}
      >
        <Icon aria-hidden className={cn("size-6 shrink-0", strong ? "text-teal" : "text-sun")} strokeWidth={1.75} />
        <span>
          <span className="tabular block text-[15px] font-semibold">{title}</span>
          <span className="mt-0.5 block text-[13px]">{note}</span>
        </span>
      </Link>
    </li>
  );
}

/** Beside the banner: what waits for the teacher, across all their classes. */
async function Waiting() {
  const classes = await getTeacherClasses();
  const unmarked = classes.find((c) => c.unmarked_lessons > 0);
  return (
    <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-(--shadow-card)">
      <h2 className="px-6 pt-5 pb-3 text-[17px] font-semibold">Хүлээгдэж байгаа</h2>
      <ul className="grid flex-1 auto-rows-fr divide-y divide-line border-t border-line">
        <WaitingRow icon={NotebookPen} label="Шалгах даалгавар" value={sum(classes, (c) => c.to_review)} href="/teacher/homework?show=review" />
        <WaitingRow
          icon={CalendarCheck}
          label="Ирц бүртгээгүй хичээл"
          value={sum(classes, (c) => c.unmarked_lessons)}
          href={unmarked ? `/teacher/classes/${unmarked.id}/lessons` : "/schedule"}
        />
      </ul>
    </section>
  );
}

function WaitingRow({ icon: Icon, label, value, href }: { icon: LucideIcon; label: string; value: number; href: string }) {
  return (
    <li>
      <Link href={href} className={cn("flex h-full items-center gap-4 px-6 py-3.5 transition-colors hover:bg-paper", focusRingInset)}>
        <span
          aria-hidden
          className={cn("grid size-10 shrink-0 place-items-center rounded-button", value ? "bg-accent-soft text-accent-strong" : "bg-sunken text-ink-muted")}
        >
          <Icon className="size-5" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1 text-[15px] leading-tight">{label}</span>
        <span className={cn("tabular text-[24px] leading-none font-semibold", !value && "text-ink-muted")}>{value}</span>
      </Link>
    </li>
  );
}
