import { formatDate, formatNumber } from "@eam/db";
import { cn } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { Avatar, BadgeIcon, LevelBar } from "@/components/visuals";
import { getAchievements, getMe } from "@/lib/data";

export const metadata: Metadata = { title: "Амжилт" };

export default function AchievementsPage() {
  return (
    <>
      <PageHeader title="Амжилт" description="XP, тэмдэг, ангийн жагсаалт" />
      <Suspense fallback={<Loading className="h-[480px]" />}>
        <Achievements />
      </Suspense>
    </>
  );
}

async function Achievements() {
  const [{ me }, { badges, board, xp }] = await Promise.all([getMe(), getAchievements()]);
  if (!me) return <NotLinked />;
  const classes = [...new Set(board.map((r) => r.group_code))];
  const earned = badges.filter((b) => b.earned_at).length;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12 lg:gap-6">
      <Card className="lg:col-span-5">
        <div className="flex items-center gap-4">
          <Avatar avatar={me.avatar} className="size-16 text-[34px]" />
          <div className="min-w-0 flex-1">
            <p className="text-[19px] font-semibold text-ink">
              {me.xp_level}-р түвшин, {me.xp_title}
            </p>
            <p className="tabular text-[14px] text-ink-muted">{formatNumber(me.xp)} XP</p>
          </div>
        </div>
        <div className="mt-4">
          <LevelBar xp={me.xp} levelMin={me.level_min} nextMin={me.next_level_min} />
        </div>
        <div className="mt-5 border-t border-line pt-4">
          <p className="text-[13px] font-semibold text-ink">XP хэрхэн цуглуулах вэ</p>
          <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[13px] text-ink-muted">
            <li>Хичээлд ирэх +10</li>
            <li>Өдрийн үг +15</li>
            <li>Даалгавар хугацаандаа +10</li>
            <li>7 өдрийн цуваа +50</li>
            <li>Mock шалгалт +20</li>
            <li>Оноо ахих +30</li>
          </ul>
        </div>
      </Card>

      <Card title={`Тэмдэг (${earned}/${badges.length})`} className="lg:col-span-7">
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4">
          {badges.map((b) => (
            <li key={b.code} className="flex flex-col items-center gap-1.5 text-center" title={b.description}>
              <BadgeIcon icon={b.icon} earned={Boolean(b.earned_at)} />
              <span className={cn("text-[13px] leading-tight", b.earned_at ? "font-medium text-ink" : "text-ink-faint")}>{b.name}</span>
              <span className="text-[11px] leading-tight text-ink-faint">{b.earned_at ? formatDate(b.earned_at) : b.description}</span>
            </li>
          ))}
        </ul>
      </Card>

      {classes.map((code) => (
        <Card key={code} title={`Ангийн XP жагсаалт, ${code}`} className="lg:col-span-6">
          <ol className="flex flex-col gap-1">
            {board
              .filter((r) => r.group_code === code)
              .map((r) => (
                <li
                  key={`${r.rank}-${r.display_name}`}
                  className={cn("flex items-center gap-3 rounded-xl px-2.5 py-2", r.is_me ? "bg-accent-soft font-semibold" : "")}
                >
                  <span className={cn("tabular w-6 text-center text-[14px]", r.rank <= 3 ? "font-bold text-ink" : "text-ink-muted")}>{r.rank}</span>
                  <Avatar avatar={r.avatar} className="size-8 text-lg" />
                  <span className="min-w-0 flex-1 truncate text-[14px] text-ink">{r.is_me ? `${r.display_name} (би)` : r.display_name}</span>
                  <span className="tabular text-[14px] text-ink">{formatNumber(r.xp)} XP</span>
                </li>
              ))}
          </ol>
        </Card>
      ))}

      <Card title="Сүүлийн XP" className="lg:col-span-6">
        <ul className="-my-2 divide-y divide-line">
          {xp.map((x, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-[14px]">
              <span className="min-w-0">
                <span className="block text-ink">{x.label}</span>
                <span className="tabular block text-[12px] text-ink-muted">
                  {formatDate(x.created_at)}
                  {x.note ? `. ${x.note}` : ""}
                </span>
              </span>
              <span className={cn("tabular shrink-0 font-semibold", x.points >= 0 ? "text-positive" : "text-negative")}>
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
