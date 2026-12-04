import { examLabels, formatDate, formatDayMonth, formatNumber, formatPercent, homeworkSkillLabels, ubDate, type Enums } from "@eam/db";
import { cn } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { BandChart, SkillBars } from "@/components/band-chart";
import { DayMap, WordCurve, WordWeek } from "@/components/growth";
import { Card, CardLink, Figure, Loading, NotLinked, PageHeader } from "@/components/page";
import { Ring } from "@/components/visuals";
import { requestNow } from "@/lib/clock";
import { getAttendance, getCourses, getHomework, getMe, getResults, getStages, getVocabDays, getVocabPlan, getWordGrowth } from "@/lib/data";
import { courseProgress, formatBand, formatScore, mainCourse, stageLabel } from "@/lib/learning";

export const metadata: Metadata = { title: "Growth" };

/** How far the student has come: the programme and its stages as rings, the words they know, and on a computer the details of each. */
export default function GrowthPage() {
  return (
    <>
      <PageHeader title="Growth" description="Хичээл, дүрэм, үгээ хэр ахиулсан бэ?" />
      <div className="flex flex-col gap-4 lg:gap-6">
        <Suspense fallback={<Loading className="h-[420px]" />}>
          <Process />
        </Suspense>
        <Suspense fallback={<Loading className="h-[420px]" />}>
          <Vocabulary />
        </Suspense>
        <Suspense fallback={<Loading className="h-80" />}>
          <Details />
        </Suspense>
      </div>
    </>
  );
}

/** Never 100% before it is, and never 0% once it has begun. */
const percent = (share: number) => (share > 0 && share < 0.01 ? "<1%" : `${Math.floor(share * 100)}%`);

/** The whole programme as one ring, and each of its stages and the vocabulary as their own. */
async function Process() {
  const [{ me }, courses, stages, plan] = await Promise.all([getMe(), getCourses(), getStages(), getVocabPlan()]);
  if (!me) return <NotLinked />;
  const now = await requestNow();
  const course = mainCourse(courses);
  if (!course) {
    return (
      <Card title="Сургалтын явц">
        <p className="text-[15px] text-ink-muted">Таныг ангид бүртгэмэгц явц энд харагдана.</p>
      </Card>
    );
  }
  const today = ubDate(new Date(now));
  const own = stages.filter((s) => s.group_code === course.group_code);
  const studied = own.reduce((sum, s) => sum + s.held - s.missed, 0);
  const held = own.reduce((sum, s) => sum + s.held, 0);
  const lessons = own.reduce((sum, s) => sum + s.lessons, 0);
  const { daysLeft } = courseProgress(course, now);
  const words = plan ? plan.total_days * plan.words_per_day : 0;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
      <section className="flex flex-col items-center justify-center gap-6 rounded-[28px] bg-accent-soft p-6 text-center lg:col-span-5 lg:p-9">
        <Ring share={lessons ? studied / lessons : 0} width={3} className="size-56 lg:size-64">
          <span className="block text-[56px] leading-none font-medium tracking-[-0.03em] text-ink lg:text-[64px]">
            {percent(lessons ? studied / lessons : 0)}
          </span>
          <span className="mt-2 block text-[15px] font-medium text-accent-ink">сургалтын явц</span>
        </Ring>
        <p className="text-[16px] leading-relaxed text-balance text-ink">
          <b className="font-semibold">{studied}</b> хичээл үзсэн, {held > studied ? `${held - studied} суугаагүй, ` : ""}
          {lessons - held}&nbsp;үлдсэн.
          <span className="block text-[14px] text-ink-muted">
            {daysLeft > 0 ? `Дуусахад ${daysLeft} хоног: ${formatDayMonth(course.end_date)}` : `Дууссан: ${formatDayMonth(course.end_date)}`}
          </span>
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-7 lg:gap-6">
        {own.map((s) => {
          const current = s.start_date <= today && today <= s.end_date;
          return (
            <Topic
              key={s.stage_no}
              name={stageLabel(s.name)}
              share={s.lessons ? (s.held - s.missed) / s.lessons : 0}
              fact={`${s.held - s.missed}/${s.lessons} хичээл`}
              state={current ? "Одоо үзэж байна" : today > s.end_date ? "Дууссан" : `Эхлэх: ${formatDayMonth(s.start_date)}`}
              current={current}
            />
          );
        })}
        {plan ? (
          <Topic
            name="Vocabulary"
            share={words ? plan.words_known / words : 0}
            fact={`${formatNumber(plan.words_known)}/${formatNumber(words)} үг`}
            state="Өдөр бүр"
            current
          />
        ) : null}
      </div>
    </div>
  );
}

function Topic({ name, share, fact, state, current }: { name: string; share: number; fact: string; state: string; current: boolean }) {
  return (
    <section
      className={cn(
        "flex min-w-0 flex-col items-center gap-3.5 rounded-[28px] p-4 text-center sm:p-5 xl:flex-row xl:gap-6 xl:p-7 xl:text-left",
        "odd:last:col-span-2",
        current ? "bg-accent-soft" : "bg-card",
      )}
    >
      <Ring share={share} width={4} className="size-[92px] xl:size-[112px]">
        <span className="text-[22px] font-semibold text-ink xl:text-[26px]">{percent(share)}</span>
      </Ring>
      <div className="min-w-0">
        <h2 className="text-[17px] leading-tight font-semibold text-balance text-ink xl:text-[19px]">{name}</h2>
        <p className="mt-1.5 text-[14px] text-ink xl:text-[15px]">{fact}</p>
        <p className={cn("mt-0.5 text-[13px]", current ? "font-medium text-accent-ink" : "text-ink-muted")}>{state}</p>
      </div>
    </section>
  );
}

/** The words: today's, all that are known, and those to go over again. The week on a phone; the whole plan on a computer. */
async function Vocabulary() {
  const [{ me }, plan, days, growth] = await Promise.all([getMe(), getVocabPlan(), getVocabDays(), getWordGrowth()]);
  if (!me || !plan) return null;
  const today = days.find((d) => d.day_no === plan.day_no);
  const given = days.reduce((sum, d) => sum + d.total, 0);
  const known = days.reduce((sum, d) => sum + d.known, 0);
  return (
    <Card title="Vocabulary" action={<CardLink href="/words">Үгээ цээжлэх</CardLink>}>
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[320px_minmax(0,1fr)] xl:gap-12">
        <div className="flex flex-col gap-8">
          <dl className="grid grid-cols-3 gap-2 text-center xl:grid-cols-1 xl:gap-5 xl:text-left">
            <Words label="Өнөөдөр цээжилсэн" value={today?.known ?? 0} of={today?.total ?? 0} />
            <Words label="Нийт мэддэг" value={known} of={given} />
            <Words label="Цээжлэх үлдсэн" value={given - known} of={given} tone="stroke-accent/45" />
          </dl>
          <div className="lg:hidden">
            <WordWeek days={days} plan={plan} />
          </div>
        </div>
        <div className="hidden min-w-0 flex-col gap-3 lg:flex">
          <h3 className="text-[15px] font-semibold text-ink">Мэддэг үгийн өсөлт</h3>
          {known && plan.day_no > 1 ? (
            <WordCurve days={days} plan={plan} growth={growth} />
          ) : (
            <p className="grid flex-1 place-content-center rounded-[22px] bg-accent-soft p-8 text-center text-[16px] text-balance text-accent-ink max-xl:py-16">
              Өдөр бүр үгээ цээжлэх тусам таны өсөлт энд зурагдана.
            </p>
          )}
        </div>
      </div>
      <div className="mt-10 hidden grid-cols-[240px_minmax(0,1fr)] items-end gap-12 lg:grid xl:grid-cols-[320px_minmax(0,1fr)]">
        <div>
          <h3 className="mb-5 text-[15px] font-semibold text-ink">7 хоногийн үг</h3>
          <WordWeek days={days} plan={plan} />
        </div>
        <div className="min-w-0">
          <h3 className="mb-5 text-[15px] font-semibold text-ink">
            {plan.total_days} өдрөөс {plan.days_done} өдрийг бүтэн цээжилсэн
          </h3>
          <DayMap days={days} plan={plan} />
        </div>
      </div>
    </Card>
  );
}

function Words({ label, value, of, tone }: { label: string; value: number; of: number; tone?: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2.5 xl:flex-row xl:gap-5">
      <dd className="contents">
        <Ring share={of ? value / of : 0} tone={tone} className="size-[92px] lg:size-24">
          <span className="text-[20px] font-semibold tracking-[-0.02em] text-ink lg:text-[22px]">{formatNumber(value)}</span>
        </Ring>
      </dd>
      <dt className="text-[14px] leading-tight text-balance text-ink xl:text-[16px]">
        {label}
        <span className="mt-0.5 block text-[13px] text-ink-muted">{formatNumber(of)} үгээс</span>
      </dt>
    </div>
  );
}

/** Attendance, homework by skill and the tests. */
async function Details() {
  const [{ me }, courses, attendance, homework, results] = await Promise.all([getMe(), getCourses(), getAttendance(), getHomework(), getResults()]);
  if (!me) return null;
  const course = mainCourse(courses);
  const present = attendance.find((a) => a.group_code === course?.group_code);
  const mocks = results.filter((r) => r.exam === "ielts_mock");
  const latest = mocks[0];
  const target = me.target_score != null ? Number(me.target_score) : null;
  const skills = (Object.keys(homeworkSkillLabels) as Enums<"homework_skill">[]).flatMap((skill) => {
    const all = homework.filter((h) => h.skill === skill);
    const marked = all.filter((h) => h.score != null && h.max_score);
    const score = marked.length ? marked.reduce((sum, h) => sum + Number(h.score) / Number(h.max_score), 0) / marked.length : null;
    return all.length ? [{ skill, all: all.length, sent: all.filter((h) => h.submitted_at).length, score }] : [];
  });

  return (
    <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12 lg:gap-6">
      <Card title="Ирц" action={<CardLink href="/schedule">Хуваарь</CardLink>} className="lg:col-span-5 xl:col-span-4">
        {present?.lessons ? (
          <div className="flex items-center gap-6">
            <Ring share={Number(present.rate ?? 0) / 100} width={4} className="size-28">
              <span className="text-[26px] font-semibold text-ink">{formatPercent(present.rate, 0)}</span>
            </Ring>
            <dl className="grid flex-1 grid-cols-[1fr_auto] gap-x-4 gap-y-1.5 text-[15px]">
              {(
                [
                  ["Ирсэн", present.present],
                  ["Хоцорсон", present.late],
                  ["Тасалсан", present.absent],
                  ["Чөлөөтэй", present.excused],
                ] as const
              ).map(([label, n]) => (
                <div key={label} className="contents">
                  <dt className="text-ink-muted">{label}</dt>
                  <dd className="font-semibold text-ink">{n}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <Empty>Анхны хичээлийн дараа ирц энд харагдана.</Empty>
        )}
      </Card>

      <Card title="Даалгавар" action={<CardLink href="/homework">Бүгд</CardLink>} className="lg:col-span-7 xl:col-span-8">
        {skills.length ? (
          <ul className="flex flex-col gap-4">
            {skills.map((s) => (
              <li key={s.skill} className="grid grid-cols-[84px_minmax(0,1fr)_auto] items-center gap-3 text-[15px] sm:grid-cols-[110px_minmax(0,1fr)_150px]">
                <span className="text-ink">{homeworkSkillLabels[s.skill]}</span>
                <span aria-hidden className="h-3 overflow-hidden rounded-full bg-accent-mid">
                  <span className="block h-full rounded-full bg-accent" style={{ width: `${(s.sent / s.all) * 100}%` }} />
                </span>
                <span className="text-right font-semibold text-ink">
                  {s.sent}/{s.all}
                  <span className="ml-2 hidden font-normal text-ink-muted sm:inline">{s.score != null ? `дундаж ${percent(s.score)}` : "дүгнээгүй"}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>Багш даалгавар өгөхөд дүрэм, унших, бичих тус бүрээр энд харагдана.</Empty>
        )}
      </Card>

      {latest || target != null ? (
        <Card title="IELTS оноо" className={cn("lg:col-span-12", results.length && "xl:col-span-8")}>
          <div className={cn("grid gap-8", latest && "lg:grid-cols-[minmax(0,1fr)_260px]")}>
            {latest ? (
              <BandChart points={[...mocks].reverse().map((m) => ({ taken_on: m.taken_on, overall: Number(m.overall) }))} target={target} />
            ) : (
              <Empty>Анхны mock шалгалтаа өгсний дараа зорилттойгоо харьцуулж харна.</Empty>
            )}
            <div className="flex flex-col gap-6">
              <dl className="grid grid-cols-2 gap-3">
                <Figure tile label="Сүүлийн mock" value={latest ? formatBand(latest.overall) : "—"} />
                <Figure tile label="Зорилт" value={target != null ? formatBand(target) : "—"} />
              </dl>
              {latest?.listening != null ? <SkillBars result={latest} target={target} /> : null}
            </div>
          </div>
        </Card>
      ) : null}

      {results.length ? (
        <Card title="Шалгалтын дүн" className={cn("lg:col-span-12", (latest || target != null) && "xl:col-span-4")}>
          <ul className="-my-2 divide-y divide-line">
            {results.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-3 text-[15px]">
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{examLabels[r.exam]}</span>
                  <span className="block text-[13px] text-ink-muted">{formatDate(r.taken_on)}</span>
                </span>
                <span className="text-[22px] font-medium text-ink">{formatScore(r.exam, r.overall)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-[15px] leading-relaxed text-ink-muted">{children}</p>;
