import { formatPercent, formatTime, ubParts, weekdayShort } from "@eam/db";
import { buttonClasses, EmptyState } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, Loading } from "@/components/page-title";
import { Avatar, LevelBar } from "@/components/visuals";
import { getAchievements, getAttendance, getMe, getSchedule } from "@/lib/data";

export const metadata: Metadata = { title: "Нүүр" };

export default function HomePage() {
  return (
    <Suspense fallback={<Loading />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const { me } = await getMe();
  if (!me) {
    return (
      <EmptyState title="Сурагчийн бүртгэлтэй холбогдоогүй байна" className="py-16">
        Академийн захиргаанд хандана уу.
      </EmptyState>
    );
  }
  const [schedule, attendance, achievements] = await Promise.all([
    getSchedule(me.student_id, 0, 14),
    getAttendance(me.student_id),
    getAchievements(me.student_id),
  ]);
  const upcoming = schedule.upcoming.filter((s) => s.status !== "cancelled").slice(0, 3);
  const marked = attendance.reduce((acc, a) => ({ attended: acc.attended + a.present + a.late, counted: acc.counted + a.present + a.late + a.absent }), {
    attended: 0,
    counted: 0,
  });

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-3xl bg-accent p-5 text-white">
        <div className="flex items-center gap-4">
          <Avatar avatar={me.avatar} className="size-16 bg-white/90 text-4xl" />
          <div className="min-w-0">
            <p className="text-[14px] text-white/85">Сайн уу,</p>
            <h1 className="truncate text-2xl font-bold">{me.nickname ?? me.first_name}</h1>
            <p className="text-[14px] font-medium">
              {me.xp_level}-р түвшин · {me.xp_title}
            </p>
          </div>
          <p className="tabular ml-auto text-right">
            <span className="block text-3xl font-bold">{me.xp}</span>
            <span className="text-[13px] text-white/85">XP</span>
          </p>
        </div>
        <div className="mt-4">
          <LevelBar xp={me.xp} levelMin={me.level_min} nextMin={me.next_level_min} />
        </div>
      </section>

      {!me.profile_completed ? (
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
                <span className="grid w-14 shrink-0 place-items-center rounded-xl bg-sunken py-1.5 text-center leading-tight">
                  <span className="text-[11px] text-ink-muted">{weekdayShort[ubParts(s.starts_at).weekday]}</span>
                  <span className="tabular text-xl font-bold">{ubParts(s.starts_at).day}</span>
                  <span className="text-[11px] text-ink-muted">{ubParts(s.starts_at).month}-р сар</span>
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
        <Card title="Ирц">
          <p className="tabular text-xl font-bold">{marked.counted ? formatPercent((marked.attended / marked.counted) * 100) : "—"}</p>
          <p className="text-[12px] text-ink-muted">{marked.attended} хичээлд ирсэн</p>
        </Card>
        <Card title="Тэмдэг">
          <p className="tabular text-xl font-bold">
            {me.badges}
            <span className="text-[14px] font-normal text-ink-muted"> / {achievements.badges.length}</span>
          </p>
          <Link href="/achievements" className="text-[12px] font-medium text-accent">
            Бүгдийг харах
          </Link>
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
