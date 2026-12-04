import { formatPercent, fullName } from "@eam/db";
import { buttonClasses, cn, focusRing, focusRingInset, linkClasses, Panel } from "@eam/ui";
import { ArrowUpRight, BookOpen, Plus, UserPlus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { classMark, classTone } from "@/components/class-tone";
import { LinkPending } from "@/components/link-pending";
import { BodySkeleton } from "@/components/page-header";
import { HomeworkTable, NoHomework } from "@/components/teaching";
import { getClassProgress, getClassWordPlan, getTeacherClasses, getTeacherHomework, type ClassStudent, type TeacherClass } from "@/lib/data/teaching";
import { param, type SearchParams } from "@/lib/data/util";
import { initials } from "@/lib/initials";
import { CalendarCard } from "@/views/home";
import { ClassCharts, percent, WordWeek } from "./class-charts";

const total = (students: ClassStudent[], pick: (s: ClassStudent) => number) => students.reduce((sum, s) => sum + pick(s), 0);

/** The teacher's classes, and everything about the one they chose (`?class=`, the first one until they do). */
export async function ClassDesk({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [classes, params] = await Promise.all([getTeacherClasses(), searchParams]);
  const chosen = classes.find((c) => c.id === param(params, "class")) ?? classes[0];
  if (!chosen) {
    return (
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Invitation
          className="xl:col-span-2"
          icon={Plus}
          title="Эхний ангиа нээгээрэй"
          action={
            <Link href="/groups/new" className={buttonClasses()}>
              Анги нээх
            </Link>
          }
        >
          Ангийн нэр, өдөр, цагаа оруулахад хуваарь өөрөө үүснэ. Дараа нь сурагчдаа нэмж, даалгавар өгнө.
        </Invitation>
        <Calendar searchParams={searchParams} />
      </div>
    );
  }
  return (
    <>
      <div className="grid grid-cols-1 items-start gap-x-5 gap-y-8 lg:grid-cols-2 xl:grid-cols-3">
        <Classes classes={classes} chosen={chosen} />
        <Suspense fallback={<BodySkeleton height={460} />}>
          <Progress c={chosen} />
        </Suspense>
      </div>
      <Suspense fallback={<BodySkeleton height={320} />}>
        <ClassCharts c={chosen} />
      </Suspense>
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <Suspense fallback={<BodySkeleton height={320} />}>
          <Homework c={chosen} />
        </Suspense>
        <Calendar searchParams={searchParams} />
      </div>
    </>
  );
}

function Calendar({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<BodySkeleton height={520} />}>
      <CalendarCard searchParams={searchParams} home="/teacher" />
    </Suspense>
  );
}

/** A column's heading stands on the canvas, over its cards. */
function Column({ title, action, className, children }: { title: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn("min-w-0", className)}>
      <div className="mb-4 flex items-baseline justify-between gap-3">
        <h2 className="min-w-0 truncate text-[19px] font-medium">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const CARD = "rounded-xl bg-surface shadow-(--shadow-card)";
const MORE = cn("shrink-0 rounded text-[13px] font-medium text-ink hover:text-accent-strong", focusRing);

/** Pressing a class shows it on this page; the tinted button opens the class itself. */
function Classes({ classes, chosen }: { classes: TeacherClass[]; chosen: TeacherClass }) {
  return (
    <Column
      title="Миний ангиуд"
      action={
        <Link href="/teacher/classes" className={MORE}>
          Бүх анги
        </Link>
      }
    >
      <ul className="flex flex-col gap-3.5">
        {classes.map((c, i) => {
          const current = c.id === chosen.id;
          return (
            <li key={c.id} className={cn(CARD, "relative flex items-center gap-4 p-5 transition-shadow hover:shadow-lg", current && "ring-2 ring-accent")}>
              <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-button text-[18px] font-semibold", classTone(i).tile)}>
                {classMark(c.code)}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <Link
                  href={`/teacher?class=${c.id}`}
                  replace
                  scroll={false}
                  aria-current={current ? "true" : undefined}
                  className={cn(
                    "block truncate text-[16px] font-semibold after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none",
                    AFTER_FOCUS,
                  )}
                >
                  {c.code}
                  <LinkPending />
                </Link>
                <span className="tabular mt-1 block truncate text-[13px] text-ink-muted">
                  {c.students} сурагч{c.to_review ? `, ${c.to_review} шалгах` : ""}
                </span>
              </span>
              <Link
                href={`/teacher/classes/${c.id}`}
                className={cn("relative shrink-0 rounded-button px-2.5 py-1.5 text-[13px] font-medium hover:underline", focusRing, classTone(i).soft)}
              >
                Нээх<span className="sr-only">: {c.code}</span>
              </Link>
            </li>
          );
        })}
        {classes.length < 4 ? (
          <li>
            <Link
              href="/groups/new"
              className={cn(
                "flex items-center gap-4 rounded-xl border border-dashed border-line-strong p-5 text-[15px] font-medium text-ink-muted",
                "transition-colors hover:border-accent hover:text-accent-strong",
                focusRing,
              )}
            >
              <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-button bg-accent-soft text-accent-strong">
                <Plus className="size-5" />
              </span>
              Анги нээх
            </Link>
          </li>
        ) : null}
      </ul>
    </Column>
  );
}

// The link covers its card, so the card carries the focus ring.
const AFTER_FOCUS = "focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent";

/** The chosen class's daily words and homework, and its students, those who need the teacher first. */
async function Progress({ c }: { c: TeacherClass }) {
  const [students, plan] = await Promise.all([getClassProgress(c.id), getClassWordPlan(c.id)]);
  if (!students.length) {
    return (
      <Column title={c.code} className="xl:col-span-2">
        <Invitation
          icon={UserPlus}
          title={c.is_own ? "Ангидаа сурагчдаа нэмээрэй" : "Ангид сурагч алга"}
          action={
            c.is_own ? (
              <Link href={`/teacher/classes/${c.id}/access`} className={buttonClasses()}>
                <Plus aria-hidden />
                Сурагч нэмэх
              </Link>
            ) : null
          }
        >
          {c.is_own
            ? "Gmail хаягаар нь нэмэхэд сурагч бүрийн гэрийн даалгавар, цээжилсэн үг, ирц энд харагдана."
            : "Ангийн багш сурагчдаа нэмэхэд тэдний үзүүлэлт энд харагдана."}
        </Invitation>
      </Column>
    );
  }

  const assigned = total(students, (s) => s.homework_set);
  const toReview = total(students, (s) => s.homework_to_review);
  const base = `/teacher/classes/${c.id}`;
  return (
    <>
      <Column title={c.code}>
        <div className={cn(CARD, "p-5")}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-[18px] leading-tight font-medium">Үг цээжлэлт</h3>
              <p className="mt-1 text-[13px] text-ink-muted">Өдрийн үгээ дуусгасан сурагч</p>
            </div>
            <Link
              href={`${base}/words`}
              title="Цээжилсэн үг"
              className={cn(
                "grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong hover:bg-accent hover:text-white",
                focusRing,
              )}
            >
              <BookOpen aria-hidden className="size-5" />
              <span className="sr-only">Цээжилсэн үг</span>
            </Link>
          </div>
          <div className="mt-4 h-40 overflow-hidden">
            {plan ? (
              <WordWeek students={students} />
            ) : (
              <p className="grid h-full place-items-center px-6 text-center text-[13px] text-ink-muted">
                Энэ хөтөлбөрт өдрийн үг байхгүй. Үгийн санг сургалтын алба холбоно.
              </p>
            )}
          </div>
        </div>
        <div className="mt-5 grid grid-cols-[3fr_2fr] gap-5">
          <Tile
            href={assigned ? `${base}/homework` : `/teacher/homework/new?class=${c.id}`}
            tone="bg-sun text-ink"
            value={formatPercent(
              percent(
                total(students, (s) => s.homework_done),
                assigned,
              ),
              0,
            )}
            label="Даалгавар хийсэн"
            note={assigned ? "Бүх сурагчийн дундаж" : "Даалгавар өгөөгүй байна"}
          />
          <Tile href={toReview ? `/teacher/homework?show=review` : `${base}/homework`} tone="bg-rose text-white" value={toReview} label="Шалгах" />
        </div>
      </Column>
      <Column
        title="Сурагчид"
        className="lg:col-span-2 xl:col-span-1"
        action={
          <Link href={base} className={MORE}>
            Бүгд
          </Link>
        }
      >
        <ul className="grid grid-cols-1 gap-3.5 md:max-xl:grid-cols-2">
          {students
            .toSorted((a, b) => b.homework_missing - a.homework_missing || wordDays(a) - wordDays(b) || a.homework_done - b.homework_done)
            .slice(0, 4)
            .map((s, i) => (
              <li key={s.student_id} className={cn(CARD, "flex items-center gap-4 p-5")}>
                <span aria-hidden className={cn("grid size-12 shrink-0 place-items-center rounded-full text-[15px] font-semibold", classTone(i).soft)}>
                  {initials(fullName(s))}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-[16px] font-semibold">{fullName(s)}</span>
                  <span className={cn("tabular mt-1 block truncate text-[13px]", s.homework_missing >= 2 ? "text-negative" : "text-ink-muted")}>
                    Даалгавар {s.homework_done}/{s.homework_set}
                    {plan ? `, үг ${wordDays(s)}/7 өдөр` : null}
                  </span>
                </span>
                <Link
                  href={`/students/${s.student_id}`}
                  className={cn("shrink-0 rounded-button bg-sunken px-2.5 py-1.5 text-[13px] font-medium text-ink hover:bg-line-strong", focusRing)}
                >
                  Харах<span className="sr-only">: {fullName(s)}</span>
                </Link>
              </li>
            ))}
        </ul>
      </Column>
    </>
  );
}

const wordDays = (s: ClassStudent) => s.word_week.filter(Boolean).length;

function Tile({ href, tone, value, label, note }: { href: string; tone: string; value: ReactNode; label: string; note?: string }) {
  return (
    <Link href={href} className={cn("group relative flex min-h-32 flex-col rounded-xl p-5", tone, focusRing)}>
      <span className="tabular text-[24px] leading-tight font-bold">{value}</span>
      <span className="text-[14px] leading-tight font-medium">{label}</span>
      <span className="mt-auto flex items-end justify-between gap-2 pt-2">
        <span className="text-[12px] leading-tight">{note}</span>
        <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-white/85 text-ink transition-transform group-hover:scale-110">
          <ArrowUpRight className="size-4" />
        </span>
      </span>
    </Link>
  );
}

/** What a class or a teacher without any data yet should do next. */
function Invitation({
  icon: Icon,
  title,
  action,
  className,
  children,
}: {
  icon: LucideIcon;
  title: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn(CARD, "flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <span aria-hidden className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent-strong">
        <Icon className="size-7" strokeWidth={1.75} />
      </span>
      <h3 className="mt-5 text-[19px] font-semibold text-balance">{title}</h3>
      <p className="mt-2 mb-6 max-w-md text-[14px] leading-relaxed text-ink-muted">{children}</p>
      {action}
    </div>
  );
}

async function Homework({ c }: { c: TeacherClass }) {
  const rows = c.is_own ? await getTeacherHomework(c.id) : [];
  const now = new Date().getTime();
  return (
    <Panel
      title="Гэрийн даалгавар"
      description={c.code}
      className="min-w-0 xl:col-span-2"
      bodyClassName="p-0"
      actions={
        <Link href={`/teacher/classes/${c.id}/homework`} className={cn(linkClasses, focusRingInset)}>
          Бүгд
        </Link>
      }
    >
      <HomeworkTable
        rows={rows.slice(0, 6)}
        now={now}
        empty={
          <NoHomework
            action={
              c.is_own ? (
                <Link href={`/teacher/homework/new?class=${c.id}`} className={buttonClasses()}>
                  Даалгавар өгөх
                </Link>
              ) : null
            }
          />
        }
      />
    </Panel>
  );
}
