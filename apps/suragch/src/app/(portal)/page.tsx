import { formatPercent, formatTime, ubParts, weekdayLabels, weekdayShort } from "@eam/db";
import { buttonClasses, cn, Swallow } from "@eam/ui";
import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CoursePath } from "@/components/course-path";
import { HomeworkRow } from "@/components/homework-row";
import { Card, CardLink, Loading, NotLinked, PageHeader } from "@/components/page";
import { Avatar, LevelBar, StreakChip } from "@/components/visuals";
import { dotsFromCounts, WordDots } from "@/components/word-dots";
import { getAttendance, getCourses, getHomework, getMe, getResults, getSchedule, getVocabDays, getVocabPlan } from "@/lib/data";
import { requestNow } from "@/lib/clock";
import { courseProgress, formatBand, homeworkState, mainCourse } from "@/lib/learning";

export const metadata: Metadata = { title: "Нүүр" };

export default function HomePage() {
  return (
    <>
      <Suspense fallback={<PageHeader title="Сайн уу!" />}>
        <Greeting />
      </Suspense>
      <Suspense fallback={<Loading className="mb-4 h-28 lg:mb-6" />}>
        <MyClass />
      </Suspense>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
        <div className="lg:col-span-8">
          <Suspense fallback={<Loading className="h-72" />}>
            <TodayWords />
          </Suspense>
        </div>
        <div className="lg:col-span-4">
          <Suspense fallback={<Loading className="h-72" />}>
            <NextLesson />
          </Suspense>
        </div>
        <div className="lg:col-span-7">
          <Suspense fallback={<Loading />}>
            <HomeworkDue />
          </Suspense>
        </div>
        <div className="flex flex-col gap-4 lg:col-span-5 lg:gap-6">
          <Suspense fallback={<Loading className="h-48" />}>
            <CourseCard />
          </Suspense>
          <Suspense fallback={<Loading className="h-32" />}>
            <LevelCard />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function Greeting() {
  const { user, me } = await getMe();
  const today = ubParts(await requestNow());
  return (
    <PageHeader
      title={`Сайн уу, ${me ? (me.nickname ?? me.first_name) : user.fullName}!`}
      description={`${weekdayLabels[today.weekday]}, ${today.month}-р сарын ${today.day}`}
    />
  );
}

/** The class the student was put in, first thing after signing in: its name, teacher and hours. */
async function MyClass() {
  const classes = (await getCourses()).filter((c) => c.enrollment_status === "active");
  if (!classes.length) return null;
  return (
    <ul className="mb-4 flex flex-col gap-4 lg:mb-6 lg:flex-row">
      {classes.map((c) => (
        <li key={c.group_code} className="min-w-0 flex-1">
          <Link
            href="/schedule"
            className={cn(
              "relative flex h-full flex-wrap items-center justify-between gap-x-8 gap-y-3 overflow-hidden rounded-2xl bg-accent px-5 py-5 text-white sm:px-7",
              "transition-colors hover:bg-accent-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
            )}
          >
            <Swallow className="pointer-events-none absolute -top-3 right-[38%] w-32 fill-white/10 max-sm:right-2" />
            <span className="relative min-w-0">
              <span className="block text-[24px] leading-tight font-bold tracking-[-0.02em] text-balance sm:text-[28px]">{c.group_code}</span>
              <span className="mt-1 block text-[14px] text-white/85">{c.course_name}</span>
            </span>
            <span className="relative leading-snug sm:text-right">
              {c.teacher_name ? <span className="block text-[15px] font-semibold">{c.teacher_name} багш</span> : null}
              <span className="tabular block text-[14px] text-white/85">
                {c.weekdays.map((d) => weekdayShort[d]).join(", ")} {formatTime(c.start_time)}–{formatTime(c.end_time)}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The day's 50 words: the portal's centre. */
async function TodayWords() {
  const [{ me }, plan, days] = await Promise.all([getMe(), getVocabPlan(), getVocabDays()]);
  if (!me) return <NotLinked />;
  if (!plan) {
    return (
      <Card title="Өдрийн 50 үг">
        <p className="text-[15px] text-ink-muted">Таны ангид өдрийн үгийн хөтөлбөр хараахан тохируулаагүй байна. Сургалтын албанаас лавлана уу.</p>
      </Card>
    );
  }
  const today = days.find((d) => d.day_no === plan.day_no);
  const total = today?.total ?? 0;
  const known = today?.known ?? 0;
  const done = total > 0 && known >= total;
  const missed = days.filter((d) => d.day_no < plan.day_no && d.total > 0 && d.known < d.total).length;

  return (
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-7">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-[17px] font-semibold text-ink">Өдрийн {plan.words_per_day} үг</h2>
            <StreakChip days={plan.streak} />
          </div>
          <p className="tabular mt-1 text-[14px] text-ink-muted">
            {plan.day_no}-р өдөр, нийт {plan.total_days} өдрөөс
          </p>
          {total === 0 ? (
            <p className="mt-5 max-w-sm text-[15px] text-ink-muted">Өнөөдрийн үгсийг сургалтын алба удахгүй оруулна. Энэ хооронд өмнөх өдрүүдээ давтаарай.</p>
          ) : (
            <p className="tabular mt-5 text-[44px] leading-none font-bold tracking-[-0.03em] text-ink">
              {known}
              <span className="text-[22px] font-semibold text-ink-faint">/{total}</span>
            </p>
          )}
          {total > 0 ? (
            <p className={cn("mt-2 text-[14px]", done ? "font-medium text-positive" : "text-ink-muted")}>
              {done ? (
                <span className="inline-flex items-center gap-1.5">
                  <CircleCheck className="size-4" aria-hidden />
                  Өнөөдрийн үгээ бүгдийг цээжиллээ. Маргааш шинэ үгс нээгдэнэ.
                </span>
              ) : known > 0 ? (
                `Үлдсэн ${total - known} үгээ цээжлээрэй.`
              ) : (
                "Өнөөдрийн үгс таныг хүлээж байна."
              )}
            </p>
          ) : null}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link href="/words" className={buttonClasses({ variant: done ? "secondary" : "primary" })}>
              {done ? "Давтах" : known > 0 ? "Үргэлжлүүлэх" : "Үгээ цээжлэх"}
            </Link>
            {missed > 0 ? (
              <Link href="/words#days" className="text-[14px] font-medium text-warning hover:underline">
                Дутуу {missed} өдөр байна
              </Link>
            ) : null}
          </div>
        </div>
        {total > 0 ? <WordDots states={dotsFromCounts(total, known)} size="lg" className="self-start sm:self-center" /> : null}
      </div>
    </section>
  );
}

async function NextLesson() {
  const [{ me }, schedule] = await Promise.all([getMe(), getSchedule(0, 14)]);
  if (!me) return null;
  const next = schedule.upcoming.find((s) => s.status !== "cancelled");
  return (
    <Card title="Дараагийн хичээл" action={<CardLink href="/schedule">Хуваарь</CardLink>} className="h-full">
      {next ? (
        <div className="flex items-start gap-4">
          <span className="grid w-16 shrink-0 place-items-center rounded-xl bg-accent-soft py-2 text-center leading-tight text-accent-strong">
            <span className="text-[12px] font-medium">{weekdayShort[ubParts(next.starts_at).weekday]}</span>
            <span className="tabular text-[26px] font-bold">{ubParts(next.starts_at).day}</span>
            <span className="text-[11px]">{ubParts(next.starts_at).month}-р сар</span>
          </span>
          <div className="min-w-0">
            <p className="tabular text-[20px] font-semibold text-ink">
              {formatTime(next.starts_at)}–{formatTime(next.ends_at)}
            </p>
            <p className="mt-0.5 text-[15px] font-medium text-ink">{next.course_name}</p>
            <p className="mt-1 text-[13px] text-ink-muted">{[next.room_name, next.teacher_name].filter(Boolean).join(", ")}</p>
            {next.topic ? <p className="mt-2 text-[13px] text-ink">Сэдэв: {next.topic}</p> : null}
          </div>
        </div>
      ) : (
        <p className="text-[14px] text-ink-muted">Ойрын 2 долоо хоногт хичээл алга.</p>
      )}
    </Card>
  );
}

async function HomeworkDue() {
  const [{ me }, homework] = await Promise.all([getMe(), getHomework()]);
  if (!me) return null;
  const now = await requestNow();
  const open = homework
    .filter((h) => ["todo", "overdue"].includes(homeworkState(h, now)))
    .sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());
  const waiting = homework.filter((h) => h.status === "submitted").length;
  return (
    <Card
      title="Хийх даалгавар"
      description={waiting ? `${waiting} даалгавар багшийн дүгнэлт хүлээж байна` : undefined}
      action={<CardLink href="/homework">Бүгд</CardLink>}
      className="h-full"
    >
      {open.length ? (
        <ul className="flex flex-col">
          {open.slice(0, 4).map((h) => (
            <HomeworkRow key={h.id} homework={h} now={now} />
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 text-[14px] text-ink-muted">
          <CircleCheck className="size-4 text-positive" aria-hidden />
          Хийх даалгавар алга. Бүгдийг илгээсэн байна.
        </p>
      )}
    </Card>
  );
}

async function CourseCard() {
  const [{ me }, courses, results, attendance] = await Promise.all([getMe(), getCourses(), getResults(), getAttendance()]);
  if (!me) return null;
  const course = mainCourse(courses);
  if (!course) return null;
  const now = await requestNow();
  const latest = results.find((r) => r.exam === "ielts_mock");
  // The IELTS plan is measured in bands; other courses by attendance and the days left.
  const banded = course.program === "ielts" || latest != null || me.target_score != null;
  const rate = attendance.find((a) => a.group_code === course.group_code)?.rate;
  return (
    <Card title={course.course_name} description={`${course.group_code} анги`} action={<CardLink href="/progress">Ахиц</CardLink>}>
      <CoursePath course={course} now={now} />
      <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-line pt-4">
        <Figure label="Хичээл" value={`${course.lessons_done}/${course.lessons_total}`} />
        {banded ? (
          <>
            <Figure label="Сүүлийн mock" value={latest ? formatBand(latest.overall) : "—"} />
            <Figure label="Зорилт" value={me.target_score != null ? formatBand(me.target_score) : "—"} accent />
          </>
        ) : (
          <>
            <Figure label="Ирц" value={formatPercent(rate)} />
            <Figure label="Үлдсэн" value={`${Math.max(0, courseProgress(course, now).daysLeft)} хоног`} />
          </>
        )}
      </dl>
    </Card>
  );
}

function Figure({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className={cn("tabular mt-0.5 text-[20px] font-bold", accent ? "text-accent-strong" : "text-ink")}>{value}</dd>
    </div>
  );
}

async function LevelCard() {
  const { me } = await getMe();
  if (!me) return null;
  return (
    <Card>
      <Link href="/achievements" className="-m-2 flex items-center gap-4 rounded-xl p-2 hover:bg-sunken focus-visible:outline-2 focus-visible:outline-accent">
        <Avatar avatar={me.avatar} className="size-12 text-2xl" />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline justify-between gap-2">
            <span className="text-[15px] font-semibold text-ink">
              {me.xp_level}-р түвшин, {me.xp_title}
            </span>
            <span className="tabular text-[14px] font-semibold text-ink">{me.xp} XP</span>
          </p>
          <div className="mt-2">
            <LevelBar xp={me.xp} levelMin={me.level_min} nextMin={me.next_level_min} />
          </div>
        </div>
      </Link>
      {!me.profile_completed ? (
        <p className="mt-4 border-t border-line pt-4 text-[14px] text-ink-muted">
          <Link href="/me/profile" className="font-medium text-accent hover:underline">
            Профайлаа бөглөөд
          </Link>{" "}
          30 XP аваарай.
        </p>
      ) : null}
    </Card>
  );
}
