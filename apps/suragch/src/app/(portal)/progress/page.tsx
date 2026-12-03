import { examLabels, formatDate, formatPercent, formatTime, programLabels, weekdayShort } from "@eam/db";
import { cn } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BandChart, SkillBars } from "@/components/band-chart";
import { CoursePath } from "@/components/course-path";
import { Card, CardLink, Loading, NotLinked, PageHeader } from "@/components/page";
import { Meter } from "@/components/visuals";
import { getAttendance, getCourses, getHomework, getMe, getResults, getVocabPlan } from "@/lib/data";
import { requestNow } from "@/lib/clock";
import { courseProgress, formatBand, formatScore, mainCourse } from "@/lib/learning";

export const metadata: Metadata = { title: "Миний ахиц" };

export default function ProgressPage() {
  return (
    <>
      <PageHeader title="Миний ахиц" description="Курсын явц, IELTS оноо ба зорилт" />
      <Suspense fallback={<Loading className="h-[520px]" />}>
        <Progress />
      </Suspense>
    </>
  );
}

async function Progress() {
  const [{ me }, courses, results, attendance, plan, homework] = await Promise.all([
    getMe(),
    getCourses(),
    getResults(),
    getAttendance(),
    getVocabPlan(),
    getHomework(),
  ]);
  if (!me) return <NotLinked />;
  const now = await requestNow();
  const course = mainCourse(courses);
  const mocks = results.filter((r) => r.exam === "ielts_mock");
  const latest = mocks[0];
  const first = mocks.at(-1);
  const target = me.target_score != null ? Number(me.target_score) : null;
  // The IELTS cards appear for an IELTS course, or once there is a mock result or a target band to show.
  const banded = course?.program === "ielts" || mocks.length > 0 || target != null;
  const gained = first && latest && first !== latest ? ` Эхний mock-оос хойш ${formatBand(Number(latest.overall) - Number(first.overall))} ахисан.` : "";
  const courseAttendance = course ? attendance.find((a) => a.group_code === course.group_code) : undefined;
  const handedIn = homework.filter((h) => h.submitted_at);
  const scored = homework.filter((h) => h.score != null && h.max_score);
  const avgScore = scored.length ? (scored.reduce((sum, h) => sum + Number(h.score) / Number(h.max_score), 0) / scored.length) * 100 : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:gap-6">
      {course ? (
        <Card
          title={course.course_name}
          description={`${course.group_code} анги, ${programLabels[course.program]}${course.teacher_name ? `, багш ${course.teacher_name}` : ""}`}
          className="lg:col-span-7"
        >
          <CoursePath course={course} now={now} />
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-4 sm:grid-cols-4">
            <Figure label="Хичээл" value={`${course.lessons_done}/${course.lessons_total}`} />
            <Figure label="Ирц" value={courseAttendance ? formatPercent(courseAttendance.rate) : "—"} />
            <Figure label="Үлдсэн" value={`${Math.max(0, courseProgress(course, now).daysLeft)} хоног`} />
            <Figure label="Цаг" value={`${course.weekdays.map((d) => weekdayShort[d]).join(", ")} ${formatTime(course.start_time)}`} small />
          </dl>
        </Card>
      ) : (
        <Card title="Курс" className="lg:col-span-7">
          <p className="text-[14px] text-ink-muted">Одоогоор идэвхтэй анги алга.</p>
        </Card>
      )}

      {banded ? (
        <Card title="IELTS зорилт" className="lg:col-span-5">
          <div className="flex items-end gap-6">
            <div>
              <p className="text-[12px] text-ink-muted">Сүүлийн mock</p>
              <p className="tabular text-[40px] leading-none font-bold text-ink">{latest ? formatBand(latest.overall) : "—"}</p>
            </div>
            <div>
              <p className="text-[12px] text-ink-muted">Зорилт</p>
              <p className="tabular text-[40px] leading-none font-bold text-accent-strong">{target != null ? formatBand(target) : "—"}</p>
            </div>
          </div>
          <p className="mt-3 text-[14px] text-ink-muted">
            {target == null
              ? "Зорилтот оноогоо сургалтын албатай тохиролцоод бүртгүүлээрэй."
              : !latest
                ? "Анхны mock шалгалтаа өгсний дараа зорилттойгоо харьцуулж харна."
                : Number(latest.overall) >= target
                  ? "Зорилтот оноондоо хүрлээ!"
                  : `Зорилт хүртэл ${formatBand(target - Number(latest.overall))} оноо дутуу.${gained}`}
          </p>
          {latest && latest.listening != null ? (
            <div className="mt-5 border-t border-line pt-4">
              <SkillBars result={latest} target={target} />
              {target != null ? <p className="mt-3 text-[12px] text-ink-muted">Босоо зураас нь зорилтот оноо.</p> : null}
            </div>
          ) : null}
        </Card>
      ) : null}

      {banded ? (
        <Card title="Mock шалгалтын оноо" description="Нийт оноо, шалгалт бүрээр" className="lg:col-span-8">
          {mocks.length ? (
            <BandChart points={[...mocks].reverse().map((m) => ({ taken_on: m.taken_on, overall: Number(m.overall) }))} target={target} />
          ) : (
            <p className="text-[14px] text-ink-muted">Mock шалгалт өгөөгүй байна.</p>
          )}
        </Card>
      ) : null}

      <Card title="Шалгалтын дүн" className={banded ? "lg:col-span-4" : "lg:col-span-5"}>
        {results.length ? (
          <ul className="-my-2 divide-y divide-line">
            {results.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
                <span className="min-w-0">
                  <span className="block font-medium text-ink">{examLabels[r.exam]}</span>
                  <span className="tabular block text-[12px] text-ink-muted">
                    {formatDate(r.taken_on)}
                    {r.listening != null ? `. L ${r.listening}, R ${r.reading}, W ${r.writing}, S ${r.speaking}` : ""}
                  </span>
                </span>
                <span className="tabular text-[18px] font-bold text-ink">{formatScore(r.exam, r.overall)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-ink-muted">Шалгалтын дүн хараахан алга.</p>
        )}
      </Card>

      <Card title="Өдрийн үг" action={<CardLink href="/words">Үгс</CardLink>} className="lg:col-span-6">
        {plan ? (
          <>
            <p className="tabular text-[32px] leading-none font-bold text-ink">
              {plan.words_known}
              <span className="ml-1.5 text-[15px] font-medium text-ink-muted">үг цээжилсэн</span>
            </p>
            <Meter value={plan.words_known} max={plan.total_days * plan.words_per_day} label="6 сарын үгийн төлөвлөгөө" className="mt-4" />
            <p className="tabular mt-2 text-[13px] text-ink-muted">
              {plan.total_days * plan.words_per_day} үгийн төлөвлөгөөнөөс. {plan.days_done} өдрийг бүрэн дуусгасан.
            </p>
          </>
        ) : (
          <p className="text-[14px] text-ink-muted">Өдрийн үгийн хөтөлбөр тохируулаагүй байна.</p>
        )}
      </Card>

      <Card title="Даалгавар" action={<CardLink href="/homework">Бүгд</CardLink>} className="lg:col-span-6">
        <dl className="grid grid-cols-2 gap-4">
          <Figure label="Илгээсэн" value={`${handedIn.length}/${homework.length}`} />
          <Figure label="Дундаж оноо" value={avgScore != null ? formatPercent(avgScore, 0) : "—"} />
        </dl>
      </Card>
    </div>
  );
}

function Figure({ label, value, small }: { label: string; value: string; small?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className={cn("tabular mt-0.5 font-bold text-ink", small ? "text-[15px]" : "text-[22px]")}>{value}</dd>
    </div>
  );
}
