import { examLabels, formatDate, formatNumber } from "@eam/db";
import { cn } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ChildSwitcher } from "@/components/child-switcher";
import { Card, Loading, PageTitle } from "@/components/page-title";
import { Avatar, BadgeIcon } from "@/components/visuals";
import { getAchievements, getActiveStudent, getResults } from "@/lib/data";

export const metadata: Metadata = { title: "Амжилт" };

export default function AchievementsPage({ searchParams }: PageProps<"/achievements">) {
  return (
    <>
      <PageTitle title="Амжилт">Тэмдэг, ангийн жагсаалт, шалгалтын дүн</PageTitle>
      <Suspense fallback={<Loading />}>
        <Achievements searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Achievements({ searchParams }: { searchParams: PageProps<"/achievements">["searchParams"] }) {
  const params = await searchParams;
  const { students, active } = await getActiveStudent(typeof params.child === "string" ? params.child : undefined);
  if (!active) return null;
  const [{ badges, board, xp }, results] = await Promise.all([getAchievements(active.student_id), getResults(active.student_id)]);
  const classes = [...new Set(board.map((r) => r.group_code))];

  return (
    <div className="flex flex-col gap-4">
      <ChildSwitcher kids={students} active={active.student_id} path="/achievements" />

      <Card title={`Тэмдэг (${badges.filter((b) => b.earned_at).length}/${badges.length})`}>
        <ul className="grid grid-cols-4 gap-3">
          {badges.map((b) => (
            <li key={b.code} className="flex flex-col items-center gap-1 text-center" title={b.description}>
              <BadgeIcon icon={b.icon} earned={Boolean(b.earned_at)} />
              <span className={cn("text-[12px] leading-tight", b.earned_at ? "font-medium text-ink" : "text-ink-faint")}>{b.name}</span>
            </li>
          ))}
        </ul>
      </Card>

      {classes.map((code) => (
        <Card key={code} title={`Ангийн XP жагсаалт · ${code}`}>
          <ol className="flex flex-col gap-1.5">
            {board
              .filter((r) => r.group_code === code)
              .map((r) => (
                <li
                  key={`${r.rank}-${r.display_name}`}
                  className={cn("flex items-center gap-3 rounded-xl px-2 py-1.5", r.is_me && "bg-accent-soft font-semibold")}
                >
                  <span className="tabular w-6 text-center text-[14px] text-ink-muted">{r.rank}</span>
                  <Avatar avatar={r.avatar} className="size-8 text-lg" />
                  <span className="min-w-0 flex-1 truncate text-[14px]">{r.display_name}</span>
                  <span className="tabular text-[14px]">{formatNumber(r.xp)} XP</span>
                </li>
              ))}
          </ol>
        </Card>
      ))}

      <Card title="Шалгалтын дүн">
        {results.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {results.map((r, i) => (
              <li key={i} className="flex items-center justify-between py-2 text-[14px]">
                <span>
                  <span className="block font-medium">{examLabels[r.exam]}</span>
                  <span className="tabular text-[12px] text-ink-muted">
                    {formatDate(r.taken_on)}
                    {r.listening != null ? ` · L ${r.listening} R ${r.reading} W ${r.writing} S ${r.speaking}` : ""}
                  </span>
                </span>
                <span className="tabular text-lg font-bold">{formatNumber(r.overall, 1)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-ink-muted">Шалгалтын дүн хараахан алга.</p>
        )}
      </Card>

      <Card title="XP түүх">
        <ul className="flex flex-col divide-y divide-line">
          {xp.map((x, i) => (
            <li key={i} className="flex items-center justify-between py-2 text-[14px]">
              <span>
                {x.label}
                <span className="tabular block text-[12px] text-ink-muted">
                  {formatDate(x.created_at)}
                  {x.note ? ` · ${x.note}` : ""}
                </span>
              </span>
              <span className="tabular font-semibold text-positive">+{x.points}</span>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
