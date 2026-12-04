import { homeworkSkillLabels, ubParts } from "@eam/db";
import { Badge, buttonClasses, cn, focusRing, focusRingInset, linkClasses, Panel } from "@eam/ui";
import { Plus, UserPlus, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { classMark, classTone } from "@/components/class-tone";
import { LinkPending } from "@/components/link-pending";
import { BodySkeleton } from "@/components/page-header";
import { lowAttendance, Meter, NoHomework, StudentCell, WeekSquares } from "@/components/teaching";
import { getClassProgress, getClassWordPlan, getTeacherClasses, getTeacherHomework, type ClassStudent, type TeacherClass } from "@/lib/data/teaching";
import { param, type SearchParams } from "@/lib/data/util";
import { meets, whenLabel } from "@/lib/when";
import { CalendarCard } from "@/views/home";
import { ClassFigures } from "./class-figures";

/** The teacher's classes, and everything about the one they chose (`?class=`, the first one until they do). */
export async function ClassDesk({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [classes, params] = await Promise.all([getTeacherClasses(), searchParams]);
  const chosen = classes.find((c) => c.id === param(params, "class")) ?? classes[0];
  const calendar = (
    <Suspense fallback={<BodySkeleton height={520} />}>
      <CalendarCard searchParams={searchParams} home="/teacher" />
    </Suspense>
  );
  if (!chosen) {
    return (
      <div className={COLUMNS}>
        <Invitation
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
        {calendar}
      </div>
    );
  }
  return (
    <>
      <Classes classes={classes} chosen={chosen} />
      <section aria-labelledby="class" className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div className="min-w-0">
            <h2 id="class" className="truncate text-[20px] leading-7 font-semibold">
              {chosen.code}
            </h2>
            <p className="tabular text-[14px] text-ink-muted">
              {chosen.course_name}. {meets(chosen)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href={`/teacher/classes/${chosen.id}`} className={buttonClasses({ variant: "secondary" })}>
              Ангийн хуудас
            </Link>
            {chosen.is_own && chosen.students ? (
              <Link href={`/teacher/homework/new?class=${chosen.id}`} className={buttonClasses()}>
                <Plus aria-hidden />
                Даалгавар өгөх
              </Link>
            ) : null}
          </div>
        </div>
        {chosen.students ? (
          <Suspense fallback={<BodySkeleton height={268} />}>
            <ClassFigures c={chosen} />
          </Suspense>
        ) : null}
        <div className={COLUMNS}>
          {chosen.students ? (
            <Suspense fallback={<BodySkeleton height={420} />}>{chosen.is_own ? <Homework c={chosen} /> : <Students c={chosen} />}</Suspense>
          ) : (
            <NoStudents c={chosen} />
          )}
          {/* Narrow screens have one column, and the students matter more there than the calendar. */}
          <div className="max-xl:order-last">{calendar}</div>
          {chosen.students && chosen.is_own ? (
            <Suspense fallback={<BodySkeleton height={420} />}>
              <Students c={chosen} wide />
            </Suspense>
          ) : null}
        </div>
      </section>
    </>
  );
}

const COLUMNS = "grid grid-cols-1 gap-6 xl:grid-cols-3";
const CARD = "rounded-xl border bg-surface shadow-(--shadow-card)";

/** Pressing a class shows it on this page. On phones the cards stand in one row that scrolls sideways. */
function Classes({ classes, chosen }: { classes: TeacherClass[]; chosen: TeacherClass }) {
  return (
    <section aria-labelledby="classes">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="classes" className="text-[17px] font-semibold">
          Миний ангиуд
        </h2>
        <Link href="/teacher/classes" className={cn(linkClasses, "rounded")}>
          Бүгд
        </Link>
      </div>
      <ul
        className={cn(
          "grid grid-cols-2 gap-4 xl:grid-cols-4",
          "max-sm:-mx-4 max-sm:snap-x max-sm:scroll-px-4 max-sm:[scrollbar-width:none] max-sm:auto-cols-[16rem] max-sm:grid-flow-col max-sm:grid-cols-none",
          "max-sm:gap-3 max-sm:overflow-x-auto max-sm:px-4 max-sm:py-1",
        )}
      >
        {classes.map((c, i) => {
          const current = c.id === chosen.id;
          return (
            <li
              key={c.id}
              className={cn(
                CARD,
                "relative flex snap-start items-center gap-3.5 p-4 transition-colors",
                current ? "border-accent ring-1 ring-accent" : "border-line hover:border-line-strong",
              )}
            >
              <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-button text-[16px] font-semibold", classTone(i))}>
                {classMark(c.code)}
              </span>
              <span className="min-w-0 flex-1">
                <Link
                  href={`/teacher?class=${c.id}`}
                  replace
                  scroll={false}
                  aria-current={current ? "true" : undefined}
                  className={cn(
                    "block truncate text-[15px] leading-5 font-semibold after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none",
                    "focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-accent",
                  )}
                >
                  {c.code}
                  <LinkPending />
                </Link>
                <span className="tabular mt-0.5 block truncate text-[13px] text-ink-muted">{c.students} сурагч</span>
              </span>
              {c.to_review ? <Badge tone="blue">{c.to_review} шалгах</Badge> : null}
            </li>
          );
        })}
        {classes.length < 4 ? (
          <li className="snap-start">
            <Link
              href="/groups/new"
              className={cn(
                "flex h-full items-center gap-3.5 rounded-xl border border-dashed border-line-strong p-4 text-[15px] font-medium text-ink-muted",
                "transition-colors hover:border-accent hover:text-accent-strong",
                focusRing,
              )}
            >
              <span aria-hidden className="grid size-11 shrink-0 place-items-center">
                <Plus className="size-5" />
              </span>
              Анги нээх
            </Link>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

// A row of the lists below. Its link covers the row.
const ROW = cn(
  "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-3 border-t border-line px-6 py-3.5 transition-colors hover:bg-paper",
  "lg:gap-x-8 [&_a]:after:absolute [&_a]:after:inset-0",
);

function Headings({ columns, children }: { columns: string; children: ReactNode }) {
  return (
    <div aria-hidden className={cn("hidden gap-x-8 px-6 pb-2.5 text-[13px] text-ink-muted lg:grid", columns)}>
      {children}
    </div>
  );
}

/** The class's latest homework: until when, how many handed it in, and what waits to be marked. */
async function Homework({ c }: { c: TeacherClass }) {
  const rows = (await getTeacherHomework(c.id)).slice(0, 5);
  const now = new Date().getTime();
  const columns = "lg:grid-cols-[minmax(0,1fr)_180px_88px]";
  return (
    <Panel
      title="Сүүлийн даалгаврууд"
      className="min-w-0 xl:col-span-2"
      bodyClassName="p-0"
      actions={
        <Link href={`/teacher/classes/${c.id}/homework`} className={cn(linkClasses, focusRingInset)}>
          Бүгд
        </Link>
      }
    >
      {rows.length ? (
        <>
          <Headings columns={columns}>
            <span>Даалгавар</span>
            <span>Илгээсэн</span>
          </Headings>
          <ul className="pb-1.5">
            {rows.map((h) => (
              <li key={h.id} className={cn(ROW, columns, "xl:py-4.5")}>
                <div className="min-w-0 max-lg:col-span-2">
                  <Link href={`/teacher/homework/${h.id}`} className={cn("block truncate rounded text-[15px] font-medium", focusRing)}>
                    {h.title}
                  </Link>
                  <span className="tabular mt-0.5 block truncate text-[13px] text-ink-muted">
                    {homeworkSkillLabels[h.skill]}, {whenLabel(h.due_at, now)}
                  </span>
                </div>
                <Meter value={h.submitted} max={h.students} />
                <span className="flex min-w-20 justify-end">
                  {h.to_review ? (
                    <Badge tone="blue">{h.to_review} шалгах</Badge>
                  ) : h.submitted ? (
                    <span className="text-[13px] text-ink-muted">Шалгасан</span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <NoHomework />
      )}
    </Panel>
  );
}

const wordDays = (s: ClassStudent) => s.word_week.filter(Boolean).length;

/** Six students of the class, those who need the teacher first. `wide`: the list has the whole width, so attendance fits too. */
async function Students({ c, wide = false }: { c: TeacherClass; wide?: boolean }) {
  const [students, plan] = await Promise.all([getClassProgress(c.id), getClassWordPlan(c.id)]);
  const weekday = ubParts(new Date().getTime()).weekday;
  const columns = wide ? "lg:grid-cols-[minmax(0,1fr)_200px_200px_200px]" : "lg:grid-cols-[minmax(0,1fr)_180px_200px]";
  return (
    <Panel
      title="Сурагчид"
      description="Анхаарах хэрэгтэй нь эхэндээ"
      className={cn("min-w-0", wide ? "xl:col-span-3" : "xl:col-span-2")}
      bodyClassName="p-0"
      actions={
        <Link href={`/teacher/classes/${c.id}`} className={cn(linkClasses, focusRingInset)}>
          Бүгд
        </Link>
      }
    >
      <Headings columns={columns}>
        <span>Сурагч</span>
        {wide ? <span>Ирц</span> : null}
        <span>Хийсэн даалгавар</span>
        {plan ? <span className="text-right">Үг цээжилсэн өдөр</span> : null}
      </Headings>
      <ul className="pb-1.5">
        {students
          .toSorted((a, b) => b.homework_missing - a.homework_missing || wordDays(a) - wordDays(b) || a.homework_done - b.homework_done)
          .slice(0, 6)
          .map((s) => (
            <li key={s.student_id} className={cn(ROW, columns)}>
              <div className="min-w-0 text-[15px] max-sm:col-span-2">
                <StudentCell
                  id={s.student_id}
                  person={s}
                  detail={
                    <span className={cn("text-[13px] lg:hidden", s.homework_missing >= 2 && "text-negative")}>
                      Даалгавар {s.homework_done}/{s.homework_set}
                    </span>
                  }
                />
              </div>
              {wide ? (
                <div className="max-lg:hidden">
                  {s.lessons ? <Meter value={s.attended} max={s.lessons} low={lowAttendance(s)} /> : <span className="text-ink-muted">—</span>}
                </div>
              ) : null}
              <Meter value={s.homework_done} max={s.homework_set} low={s.homework_missing >= 2} className="max-lg:hidden" />
              {plan ? (
                <span className="max-sm:col-span-2 max-sm:pl-12 sm:justify-self-end">
                  <WeekSquares week={s.word_week} weekday={weekday} />
                </span>
              ) : null}
            </li>
          ))}
      </ul>
    </Panel>
  );
}

function NoStudents({ c }: { c: TeacherClass }) {
  return (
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
  );
}

/** What a class or a teacher without any data yet should do next. */
function Invitation({ icon: Icon, title, action, children }: { icon: LucideIcon; title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <div className={cn(CARD, "flex flex-col items-center justify-center border-line px-6 py-14 text-center xl:col-span-2")}>
      <span aria-hidden className="grid size-14 place-items-center rounded-full bg-accent-soft text-accent-strong">
        <Icon className="size-6" strokeWidth={1.75} />
      </span>
      <h3 className="mt-5 text-[20px] font-semibold text-balance">{title}</h3>
      <p className="mt-2 mb-6 max-w-md text-[15px] leading-relaxed text-balance text-ink-muted">{children}</p>
      {action}
    </div>
  );
}
