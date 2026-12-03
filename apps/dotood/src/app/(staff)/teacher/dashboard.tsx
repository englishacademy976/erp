import { formatMNTCompact, formatTime } from "@eam/db";
import { buttonClasses, cn, EmptyState, focusRing, linkClasses, Panel } from "@eam/ui";
import Link from "next/link";
import { Suspense } from "react";
import { ClassCard } from "@/components/class-card";
import { BodySkeleton } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { requireUser } from "@/lib/auth";
import { getDaySessions, getTeacherMonth } from "@/lib/data/dashboard";
import { getTeacherClasses, getTeacherHomework } from "@/lib/data/teaching";
import type { SearchParams } from "@/lib/data/util";
import { whenLabel } from "@/lib/when";
import { CalendarCard, DeniedNotice, HomeGrid, hours } from "@/views/home";

/** 5. The teacher's home: today's lessons, what is waiting for them, and every class they teach. */
export function TeacherDashboard({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <Suspense fallback={null}>
        <DeniedNotice searchParams={searchParams} />
      </Suspense>
      <HomeGrid
        main={
          <>
            <Suspense fallback={<BodySkeleton height={116} />}>
              <Figures />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={240} />}>
              <Today />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={480} />}>
              <Classes />
            </Suspense>
          </>
        }
        side={
          <div className="flex min-w-0 flex-col gap-6">
            <Suspense fallback={<BodySkeleton height={280} />}>
              <ToReview />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={640} />}>
              <CalendarCard searchParams={searchParams} home="/teacher" />
            </Suspense>
          </div>
        }
      />
    </>
  );
}

async function Figures() {
  const user = await requireUser();
  const [classes, month] = await Promise.all([getTeacherClasses(), user.teacherId ? getTeacherMonth(user.teacherId) : null]);
  const sum = (pick: (c: (typeof classes)[number]) => number) => classes.reduce((total, c) => total + pick(c), 0);
  const unmarked = sum((c) => c.unmarked_lessons);
  return (
    <StatStrip
      className="sm:grid-cols-4 xl:grid-cols-4"
      stats={[
        { label: "Анги", value: classes.length, note: `${sum((c) => c.students)} сурагч` },
        { label: "Шалгах даалгавар", value: sum((c) => c.to_review), note: `${sum((c) => c.open_homework)} даалгавар явагдаж байна` },
        { label: "Ирц бүртгээгүй", value: unmarked, note: "Сүүлийн 30 хоног", tone: unmarked ? "negative" : "neutral" },
        { label: "Энэ сард заасан", value: hours(month?.hours?.teaching_hours), note: `Цалин ${formatMNTCompact(month?.hours?.total_pay ?? 0)}` },
      ]}
    />
  );
}

/** Today's lessons in order, each with its register; on a day off, when the next lesson is. */
async function Today() {
  const user = await requireUser();
  const [{ sessions }, classes] = await Promise.all([getDaySessions(undefined, user.teacherId ?? undefined), getTeacherClasses()]);
  const now = new Date().getTime();
  const lessons = user.teacherId ? sessions.filter((s) => s.status !== "cancelled") : [];
  const next = classes.flatMap((c) => (c.next_lesson_at ? [{ at: c.next_lesson_at, code: c.code }] : [])).toSorted((a, b) => a.at.localeCompare(b.at))[0];

  return (
    <Panel
      title="Өнөөдрийн хичээл"
      actions={
        <Link href="/schedule" className={linkClasses}>
          Хуваарь
        </Link>
      }
      bodyClassName="p-0"
    >
      {lessons.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {lessons.map((s) => {
            const live = Date.parse(s.starts_at) <= now && Date.parse(s.ends_at) > now;
            return (
              <li key={s.id} className={cn("flex items-center gap-4 px-6 py-4 sm:gap-5", live && "bg-accent-soft/60")}>
                <span className="tabular w-12 shrink-0 text-[17px] leading-tight font-semibold">
                  {formatTime(s.starts_at)}
                  <span className="block text-[12px] font-normal text-ink-muted">{formatTime(s.ends_at)}</span>
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <Link href={`/teacher/classes/${s.group_id}`} className={cn("rounded font-semibold whitespace-nowrap hover:text-accent-strong", focusRing)}>
                    {s.groups?.code}
                  </Link>
                  <span className="mt-1 block truncate text-[13px] text-ink-muted">{[s.groups?.courses?.name, s.rooms?.name].filter(Boolean).join(", ")}</span>
                </span>
                {s.status === "completed" ? (
                  <Link href={`/sessions/${s.id}`} className={linkClasses}>
                    Ирц<span className="max-sm:sr-only"> бүртгэсэн</span>
                  </Link>
                ) : (
                  <Link href={`/sessions/${s.id}`} className={buttonClasses({ variant: Date.parse(s.starts_at) <= now ? "primary" : "secondary", size: "sm" })}>
                    Ирц<span className="max-sm:sr-only"> бүртгэх</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Өнөөдөр хичээлгүй" className="border-t border-line py-10">
          {next ? `Дараагийн хичээл: ${next.code}, ${whenLabel(next.at, now)}` : "Товлосон хичээл алга."}
        </EmptyState>
      )}
    </Panel>
  );
}

async function Classes() {
  const classes = await getTeacherClasses();
  const now = new Date().getTime();
  return (
    <section>
      <h2 className="mb-4 text-[17px] font-semibold tracking-[-0.01em]">Миний ангиуд</h2>
      {classes.length ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-5">
          {classes.map((c) => (
            <ClassCard key={c.id} c={c} now={now} />
          ))}
        </ul>
      ) : (
        <Panel>
          <EmptyState title="Танд анги хуваарилаагүй байна">Сургалтын алба анги хуваарилмагц энд гарна.</EmptyState>
        </Panel>
      )}
    </section>
  );
}

/** Homework with answers waiting, the oldest deadline first. */
async function ToReview() {
  const waiting = (await getTeacherHomework()).filter((h) => h.to_review > 0).toReversed();
  return (
    <Panel
      title="Шалгах даалгавар"
      actions={
        <Link href="/teacher/homework?show=review" className={linkClasses}>
          Бүгд
        </Link>
      }
    >
      {waiting.length ? (
        <ul className="-my-1 flex flex-col">
          {waiting.slice(0, 5).map((h) => (
            <li key={h.id}>
              <Link href={`/teacher/homework/${h.id}`} className={cn("-mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-paper", focusRing)}>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[14px] font-medium">{h.title}</span>
                  <span className="tabular mt-0.5 block text-[12px] text-ink-muted">{h.group_code}</span>
                </span>
                <span className="tabular shrink-0 text-[14px] font-semibold text-accent-strong">{h.to_review}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[14px] text-ink-muted">Шалгах даалгавар алга. Сурагч хариугаа илгээмэгц энд гарна.</p>
      )}
    </Panel>
  );
}
