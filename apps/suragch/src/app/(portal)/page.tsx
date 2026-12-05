import { formatDayMonth, formatNumber, formatTime, ubDate, ubParts, weekdayLabels, weekdayShort } from "@eam/db";
import { buttonClasses, cn, focusRing, Swallow } from "@eam/ui";
import { ChevronRight, CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { cardClasses } from "@/components/card";
import { CoursePath } from "@/components/course-path";
import { Arrow, HomeworkRow } from "@/components/homework-row";
import { CalendarIcon, HomeworkIcon, LessonIcon, type Icon } from "@/components/icons";
import { CardLink, Figure, Loading, NotLinked, PageHeader, SectionTitle } from "@/components/page";
import { Planner, type PlanItem } from "@/components/planner";
import { InstallApp } from "@/components/install-app";
import { Avatar, Ring } from "@/components/visuals";
import { getAttendance, getCalendar, getCourses, getHomework, getLeaderboard, getMe, getResults, getVocabDays, getVocabPlan } from "@/lib/data";
import { requestNow } from "@/lib/clock";
import { formatBand, homeworkState, mainCourse, type Tone } from "@/lib/learning";

export const metadata: Metadata = { title: "Нүүр" };

export default function HomePage() {
  return (
    <>
      <Suspense fallback={<PageHeader title="Сайн уу!" description="Өнөөдөр юу сурах вэ?" />}>
        <Greeting />
      </Suspense>
      <InstallApp dismissible className="-mt-2 mb-8 lg:hidden" />
      <div className="grid grid-cols-1 gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-10">
          <section>
            <SectionTitle>Миний ахиц</SectionTitle>
            <Suspense fallback={<Loading className="h-56" />}>
              <MyProgress />
            </Suspense>
          </section>
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 lg:grid-cols-2">
            <Suspense fallback={<Loading className="h-80" />}>
              <HomeworkDue />
            </Suspense>
            <Suspense fallback={<Loading className="h-80" />}>
              <MyClass />
            </Suspense>
          </div>
        </div>
        <div className="min-w-0">
          <SectionTitle action={<CardLink href="/schedule">Бүгд</CardLink>}>Хуваарь</SectionTitle>
          <Suspense fallback={<Loading className="h-96" />}>
            <Plan />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function Greeting() {
  const [{ user, me }, lessons] = await Promise.all([getMe(), getCalendar()]);
  const now = await requestNow();
  const next = lessons.find((l) => l.status !== "cancelled" && new Date(l.ends_at).getTime() > now);
  const today = ubDate(new Date(now));
  const [line, emoji] = !next
    ? [`${weekdayLabels[ubParts(now).weekday]}, ${formatDayMonth(today)}. Өнөөдөр юу сурах вэ?`, "📚"]
    : ubDate(next.starts_at) === today
      ? [`Өнөөдөр ${formatTime(next.starts_at)} цагт хичээлтэй. Амжилт хүсье!`, "💪"]
      : [`Дараагийн хичээл: ${weekdayLabels[ubParts(next.starts_at).weekday]}, ${formatTime(next.starts_at)}.`, "📚"];
  return (
    <PageHeader
      title={`Сайн уу, ${me ? (me.nickname ?? me.first_name) : user.fullName}!`}
      description={
        <>
          {line}&nbsp;
          <span aria-hidden className="align-[-3px] text-[22px] leading-none">
            {emoji}
          </span>
        </>
      }
    />
  );
}

/** The day's words, which come first, and how far the student is with the lessons, the homework and the attendance. */
async function MyProgress() {
  const [{ me }, plan, days, courses, homework, attendance] = await Promise.all([
    getMe(),
    getVocabPlan(),
    getVocabDays(),
    getCourses(),
    getHomework(),
    getAttendance(),
  ]);
  if (!me) return <NotLinked />;
  const course = mainCourse(courses);
  const present = attendance.find((a) => a.group_code === course?.group_code) ?? attendance[0];
  const handedIn = homework.filter((h) => h.submitted_at).length;
  const today = plan ? days.find((d) => d.day_no === plan.day_no) : undefined;
  const missed = plan ? days.filter((d) => d.day_no < plan.day_no && d.total > 0 && d.known < d.total).length : 0;
  return (
    <div className="grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-[minmax(0,1.9fr)_repeat(3,minmax(0,1fr))]">
      {plan ? (
        today?.total ? (
          <Today
            avatar={me.avatar}
            value={today.known}
            of={today.total}
            label={today.known >= today.total ? "Өнөөдрийн үгээ цээжиллээ" : "Өнөөдрийн үг"}
            href="/words"
            button={today.known >= today.total ? "Давтах" : today.known ? "Үргэлжлүүлэх" : "Үгээ цээжлэх"}
            more={missed ? <Link href="/words#days">Дутуу {missed} өдөр</Link> : null}
          />
        ) : (
          <Today
            avatar={me.avatar}
            value={plan.words_known}
            of={plan.total_days * plan.words_per_day}
            label="Цээжилсэн үг. Өнөөдрийнх удахгүй орно"
            href="/words"
            button="Өмнөх үгсээ давтах"
          />
        )
      ) : (
        <Today
          avatar={me.avatar}
          value={me.xp}
          of={me.next_level_min ?? me.xp}
          label={`XP, ${me.xp_level}-р түвшин`}
          href="/achievements"
          button="Амжилтаа харах"
        />
      )}
      <Share
        icon={LessonIcon}
        tone="red"
        name="Хичээл"
        href="/growth"
        value={course ? `${course.lessons_done}/${course.lessons_total}` : "—"}
        share={course?.lessons_total ? course.lessons_done / course.lessons_total : null}
      />
      <Share
        icon={HomeworkIcon}
        tone="yellow"
        name="Даалгавар"
        href="/homework"
        value={homework.length ? `${handedIn}/${homework.length}` : "—"}
        share={homework.length ? handedIn / homework.length : null}
      />
      <Share
        icon={CalendarIcon}
        tone="blue"
        name="Ирц"
        href="/schedule"
        value={present?.lessons ? `${present.present + present.late}/${present.lessons}` : "—"}
        share={present?.rate == null ? null : Number(present.rate) / 100}
      />
    </div>
  );
}

/** What to do today: how far it is, the student's own face, and the button that goes on with it. */
function Today(p: { avatar: string | null; value: number; of: number; label: string; href: string; button: string; more?: ReactNode }) {
  const share = p.of ? Math.min(100, (p.value / p.of) * 100) : 0;
  return (
    <section className="col-span-3 flex flex-col rounded-[28px] bg-accent p-6 text-white lg:col-span-1">
      <div className="flex items-start justify-between gap-3">
        <p>
          <span className="block text-[34px] leading-none font-medium tracking-[-0.02em]">
            {formatNumber(p.value)}
            <span className="text-white/75">/{formatNumber(p.of)}</span>
          </span>
          <span className="mt-2 block text-[15px] font-medium">{p.label}</span>
        </p>
        <span className="relative shrink-0">
          <span aria-hidden className="absolute inset-0 translate-x-2 rounded-full bg-white/35" />
          <Avatar avatar={p.avatar} className="relative size-14 bg-surface text-[30px]" />
        </span>
      </div>
      <div className="mt-7 mb-6" aria-hidden>
        <div className="h-2 rounded-full bg-white/30">
          <div className="h-full rounded-full bg-white" style={{ width: `${share}%` }} />
        </div>
      </div>
      <div className={cn("mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] font-medium", "[&>a:last-child:not(:first-child)]:hover:underline")}>
        <Link href={p.href} className={buttonClasses({ variant: "inverse", className: "h-11 px-5 text-[15px] font-semibold text-accent-ink" })}>
          {p.button}
        </Link>
        {p.more}
      </div>
    </section>
  );
}

/** One part of the studies in its own colour: how much of it is done, in figures and as a percentage. The whole card is the link. */
function Share({ icon: Icon, tone, name, value, share, href }: { icon: Icon; tone: Tone; name: string; value: string; share: number | null; href: string }) {
  return (
    <Link
      href={href}
      className={cn("flex min-w-0 flex-col rounded-[28px] bg-card p-4 transition-transform duration-200 hover:-translate-y-1 sm:p-5", focusRing)}
    >
      <span className="flex items-center justify-between gap-1">
        <Icon className="size-6 shrink-0 text-ink sm:size-7" />
        <span className="text-[14px] font-medium text-ink-muted sm:text-[15px]">{value}</span>
      </span>
      <span className="mt-4 text-[14px] font-medium text-ink sm:text-[16px]">{name}</span>
      <span className="mt-auto pt-6">
        <Ring share={share} tone={tone} className="size-[72px] text-[17px] sm:size-24 sm:text-[22px]" />
      </span>
    </Link>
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
    <section className="flex min-w-0 flex-col">
      <SectionTitle count={open.length} action={<CardLink href="/homework">Бүгд</CardLink>}>
        Хийх даалгавар
      </SectionTitle>
      <div className={cn(cardClasses, "flex flex-1 flex-col")}>
        {open.length ? (
          <ul className="-my-1.5 flex flex-col gap-1">
            {open.slice(0, 4).map((h) => (
              <HomeworkRow key={h.id} homework={h} now={now} />
            ))}
          </ul>
        ) : (
          <Nothing icon={homework.length ? <CircleCheck className="size-7" /> : <HomeworkIcon className="size-7" />}>
            {homework.length ? "Бүх даалгавраа илгээсэн байна." : "Багш даалгавар өгөхөд энд гарч ирнэ."}
          </Nothing>
        )}
        {waiting ? <p className="mt-4 text-[14px] text-ink-muted">{waiting} даалгавар багшийн дүгнэлт хүлээж байна.</p> : null}
      </div>
    </section>
  );
}

/** What a card says while it has nothing to show. */
function Nothing({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="grid min-h-44 flex-1 place-content-center justify-items-center gap-4 text-center">
      <span aria-hidden className="grid size-16 place-items-center rounded-[22px] bg-accent-mid text-accent-ink">
        {icon}
      </span>
      <p className="max-w-64 text-[15px] leading-relaxed text-balance text-ink-muted">{children}</p>
    </div>
  );
}

/** The class the student was put in: its name, teacher, hours, classmates and how far the programme is. */
async function MyClass() {
  const [{ me }, courses] = await Promise.all([getMe(), getCourses()]);
  if (!me) return null;
  const now = await requestNow();
  const classes = courses.filter((c) => c.enrollment_status === "active");
  return (
    <section className="flex min-w-0 flex-col">
      <SectionTitle action={<CardLink href="/growth">Growth</CardLink>}>Миний анги</SectionTitle>
      <div className={cn(cardClasses, "flex flex-1 flex-col gap-7")}>
        {classes.map((c) => (
          <div key={c.group_code}>
            <div className="flex items-center gap-4">
              <span className="grid size-[84px] shrink-0 place-items-center rounded-[26px] bg-accent">
                <Swallow className="w-14 fill-white" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[18px] font-semibold text-ink">{c.group_code}</h3>
                {c.teacher_name ? <p className="mt-0.5 truncate text-[14px] text-ink-muted">{c.teacher_name} багш</p> : null}
                <p className="mt-0.5 text-[14px] text-ink-muted">
                  {c.weekdays.map((d) => weekdayShort[d]).join(", ")} {formatTime(c.start_time)}–{formatTime(c.end_time)}
                </p>
              </div>
            </div>
            <div className="mt-6">
              <CoursePath course={c} now={now} />
            </div>
            {c === classes[0] ? (
              <Suspense fallback={null}>
                <Target />
              </Suspense>
            ) : null}
            <Suspense fallback={null}>
              <Classmates group={c.group_code} />
            </Suspense>
          </div>
        ))}
        {classes.length ? null : <Nothing icon={<Swallow className="w-9 fill-current" />}>Таныг ангид бүртгэмэгц анги, багш, цаг энд харагдана.</Nothing>}
        {me.profile_completed ? null : (
          <Link
            href="/me/profile"
            className={cn(
              "mt-auto flex items-center gap-3 rounded-[20px] bg-accent-soft px-4 py-3.5 text-[14px] font-medium text-accent-ink hover:bg-accent-mid",
              focusRing,
            )}
          >
            <span className="flex-1">Профайлаа бөглөөд 30 XP аваарай</span>
            <ChevronRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
    </section>
  );
}

/** The latest mock test and the score the student is after. */
async function Target() {
  const [{ me }, results] = await Promise.all([getMe(), getResults()]);
  const latest = results.find((r) => r.exam === "ielts_mock");
  if (!latest && me?.target_score == null) return null;
  return (
    <dl className="mt-6 grid grid-cols-2 gap-3">
      <Figure tile label="Сүүлийн mock" value={latest ? formatBand(latest.overall) : "—"} />
      <Figure tile label="Зорилт" value={me?.target_score != null ? formatBand(me.target_score) : "—"} />
    </dl>
  );
}

/** The faces of classmates who agreed to be listed. */
async function Classmates({ group }: { group: string }) {
  const others = (await getLeaderboard()).filter((r) => r.group_code === group && !r.is_me);
  if (!others.length) return null;
  return (
    <Link href="/achievements" className={cn("group mt-6 flex items-center gap-3 rounded-full", focusRing)}>
      <span className="flex">
        {others.slice(0, 5).map((r, i) => (
          <Avatar key={r.display_name} avatar={r.avatar} className={cn("size-10 bg-accent-mid text-xl ring-[3px] ring-card", i > 0 && "-ml-3")} />
        ))}
      </span>
      <span className="flex-1 text-[14px] text-ink-muted">Ангийнхан</span>
      <Arrow />
    </Link>
  );
}

async function Plan() {
  const [{ me }, lessons, homework] = await Promise.all([getMe(), getCalendar(), getHomework()]);
  if (!me) return null;
  const now = await requestNow();
  const items: (PlanItem & { at: string })[] = [
    ...lessons.map((l) => ({
      id: l.session_id,
      kind: "lesson" as const,
      at: l.starts_at,
      date: ubDate(l.starts_at),
      title: l.topic ?? "Хичээл",
      note: l.status === "cancelled" ? "Цуцлагдсан" : `${formatTime(l.starts_at)}–${formatTime(l.ends_at)}, ${l.group_code}`,
      href: "/schedule",
      behind: l.status === "cancelled" || new Date(l.ends_at).getTime() <= now,
    })),
    ...homework.map((h) => ({
      id: h.id,
      kind: "homework" as const,
      at: h.due_at,
      date: ubDate(h.due_at),
      title: h.title,
      note: h.submitted_at ? "Илгээсэн" : `${formatTime(h.due_at)} хүртэл`,
      href: `/homework/${h.id}`,
      behind: homeworkState(h, now) !== "todo",
    })),
  ];
  items.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  return <Planner today={ubDate(new Date(now))} items={items} />;
}
