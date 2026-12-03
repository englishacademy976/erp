import { formatDayMonth, formatMNT, formatTime, weekdayShort, ubParts } from "@eam/db";
import { buttonClasses, EmptyState } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChildSwitcher } from "@/components/child-switcher";
import { Card, Loading } from "@/components/page-title";
import { Avatar, LevelBar } from "@/components/visuals";
import { getAchievements, getActiveStudent, getMoney, getSchedule } from "@/lib/data";

export const metadata: Metadata = { title: "Нүүр" };

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <Suspense fallback={<Loading />}>
      <Home searchParams={searchParams} />
    </Suspense>
  );
}

async function Home({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const params = await searchParams;
  const { user, students, active } = await getActiveStudent(typeof params.child === "string" ? params.child : undefined);
  if (!active) {
    return (
      <EmptyState title="Холбогдсон сурагч алга" className="py-16">
        Академийн захиргаанд хандана уу.
      </EmptyState>
    );
  }
  const [schedule, money, achievements] = await Promise.all([
    getSchedule(active.student_id, 0, 14),
    getMoney(active.student_id),
    getAchievements(active.student_id),
  ]);
  const upcoming = schedule.upcoming.filter((s) => s.status !== "cancelled").slice(0, 3);
  const balance = money.balances.reduce((sum, b) => sum + Math.max(Number(b.balance), 0), 0);
  const isStudent = user.role === "student";
  const name = active.nickname ?? active.first_name;

  return (
    <div className="flex flex-col gap-4">
      <ChildSwitcher kids={students} active={active.student_id} path="/" />

      <section className="rounded-3xl bg-accent p-5 text-white">
        <div className="flex items-center gap-4">
          <Avatar avatar={active.avatar} className="size-16 bg-white/90 text-4xl" />
          <div className="min-w-0">
            <p className="text-[14px] text-white/85">{isStudent ? "Сайн уу," : "Таны хүүхэд"}</p>
            <h1 className="truncate text-2xl font-bold">{name}</h1>
            <p className="text-[14px] font-medium">
              {active.xp_level}-р түвшин · {active.xp_title}
            </p>
          </div>
          <p className="tabular ml-auto text-right">
            <span className="block text-3xl font-bold">{active.xp}</span>
            <span className="text-[13px] text-white/85">XP</span>
          </p>
        </div>
        <div className="mt-4">
          <LevelBar xp={active.xp} levelMin={active.level_min} nextMin={active.next_level_min} />
        </div>
      </section>

      {isStudent && !active.profile_completed ? (
        <Card className="border-accent/40 bg-accent-soft">
          <p className="text-[15px] font-semibold text-ink">Профайлаа бөглөөд +30 XP ав!</p>
          <p className="mt-1 text-[14px] text-ink-muted">Хоч, дүр, зорилгоо оруулаарай.</p>
          <Link href="/me" className={`${buttonClasses({ size: "sm" })} mt-3`}>
            Профайл бөглөх
          </Link>
        </Card>
      ) : null}

      <Card title="Дараагийн хичээлүүд">
        {upcoming.length ? (
          <ul className="flex flex-col gap-3">
            {upcoming.map((s) => (
              <li key={s.session_id} className="flex items-center gap-3">
                <span className="grid w-14 shrink-0 place-items-center rounded-xl bg-sunken py-1.5 text-center">
                  <span className="text-[11px] text-ink-muted">{weekdayShort[ubParts(s.starts_at).weekday]}</span>
                  <span className="tabular text-[15px] font-bold">{formatDayMonth(s.starts_at)}</span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">{s.course_name}</span>
                  <span className="tabular block text-[13px] text-ink-muted">
                    {formatTime(s.starts_at)}–{formatTime(s.ends_at)} · {s.room_name ?? "танхим"} · {s.teacher_name ?? ""}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-ink-muted">Ойрын 2 долоо хоногт хичээл алга.</p>
        )}
      </Card>

      <div className="grid grid-cols-2 gap-4">
        <Card title="Төлбөрийн үлдэгдэл">
          <p className={`tabular text-xl font-bold ${balance > 0 ? "text-negative" : "text-positive"}`}>{balance > 0 ? formatMNT(balance) : "Төлөгдсөн"}</p>
        </Card>
        <Card title="Тэмдэг">
          <p className="tabular text-xl font-bold">
            {active.badges}
            <span className="text-[14px] font-normal text-ink-muted"> / {achievements.badges.length}</span>
          </p>
        </Card>
      </div>

      <Card title="Сүүлийн XP">
        <ul className="flex flex-col divide-y divide-line">
          {achievements.xp.slice(0, 5).map((x, i) => (
            <li key={i} className="flex items-center justify-between py-2 text-[14px]">
              <span>
                {x.label}
                {x.note ? <span className="block text-[12px] text-ink-muted">{x.note}</span> : null}
              </span>
              <span className={`tabular font-semibold ${x.points >= 0 ? "text-positive" : "text-negative"}`}>
                {x.points >= 0 ? "+" : ""}
                {x.points}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
