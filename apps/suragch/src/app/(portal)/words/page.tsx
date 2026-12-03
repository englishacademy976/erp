import { addDays, formatDayMonth } from "@eam/db";
import { cn, focusRingInset } from "@eam/ui";
import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { StreakChip } from "@/components/visuals";
import { getMe, getVocabDays, getVocabPlan, getVocabWords, type VocabDay, type VocabPlan } from "@/lib/data";
import { Study } from "./study";

export const metadata: Metadata = { title: "Өдрийн 50 үг" };

export default function WordsPage({ searchParams }: PageProps<"/words">) {
  return (
    <>
      <PageHeader title="Өдрийн 50 үг" description="Өдөр бүр шинэ 50 үг. Картаар цээжилж, шалгалтаар бататгаарай." />
      <Suspense fallback={<Loading className="h-[480px]" />}>
        <Words searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Words({ searchParams }: { searchParams: PageProps<"/words">["searchParams"] }) {
  const [{ me }, plan, days, params] = await Promise.all([getMe(), getVocabPlan(), getVocabDays(), searchParams]);
  if (!me) return <NotLinked />;
  if (!plan) {
    return (
      <Card>
        <p className="text-[15px] font-semibold text-ink">Өдрийн үгийн хөтөлбөр алга</p>
        <p className="mt-1 text-[14px] text-ink-muted">Таны ангид өдрийн үгийн хөтөлбөр хараахан тохируулаагүй байна. Сургалтын албанаас лавлана уу.</p>
      </Card>
    );
  }
  const requested = Number(params.day);
  const day = Number.isInteger(requested) && requested >= 1 && requested <= plan.day_no ? requested : plan.day_no;
  const words = await getVocabWords(day);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
      {words.length ? (
        <Study key={day} day={day} isToday={day === plan.day_no} words={words} />
      ) : (
        <Card>
          <p className="text-[15px] font-semibold text-ink">{day}-р өдрийн үгсийг хараахан оруулаагүй байна</p>
          <p className="mt-1 text-[14px] text-ink-muted">Сургалтын алба удахгүй оруулна. Энэ хооронд өмнөх өдрүүдээ давтаарай.</p>
        </Card>
      )}
      <div className="flex flex-col gap-4 lg:sticky lg:top-28">
        <PlanSummary plan={plan} />
        <DayList days={days} plan={plan} selected={day} />
      </div>
    </div>
  );
}

function PlanSummary({ plan }: { plan: VocabPlan }) {
  return (
    <Card>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-ink">{plan.deck_name}</p>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3">
        <div>
          <dt className="text-[12px] text-ink-muted">Цуваа</dt>
          <dd className="mt-1">
            <StreakChip days={plan.streak} />
          </dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink-muted">Өдөр</dt>
          <dd className="tabular mt-1 text-[20px] font-bold text-ink">{plan.days_done}</dd>
        </div>
        <div>
          <dt className="text-[12px] text-ink-muted">Нийт үг</dt>
          <dd className="tabular mt-1 text-[20px] font-bold text-ink">{plan.words_known}</dd>
        </div>
      </dl>
      <p className="tabular mt-4 border-t border-line pt-3 text-[13px] text-ink-muted">
        {plan.day_no}-р өдөр, {plan.total_days} өдрийн хөтөлбөр. Дуусахад {plan.total_days * plan.words_per_day} үг.
      </p>
    </Card>
  );
}

/** Every open day, newest first: finished days get a tick, unfinished ones show how far along they are. */
function DayList({ days, plan, selected }: { days: VocabDay[]; plan: VocabPlan; selected: number }) {
  return (
    <section id="days" className="rounded-2xl border border-line bg-surface">
      <h2 className="border-b border-line px-5 py-3.5 text-[15px] font-semibold text-ink">Өдрүүд</h2>
      <ol className="max-h-[420px] overflow-y-auto p-2">
        {days.map((d) => {
          const done = d.completed_on != null || (d.total > 0 && d.known >= d.total);
          const date = addDays(plan.start_date, d.day_no - 1);
          return (
            <li key={d.day_no}>
              <Link
                href={d.day_no === plan.day_no ? "/words" : `/words?day=${d.day_no}`}
                aria-current={d.day_no === selected ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px]",
                  focusRingInset,
                  d.day_no === selected ? "bg-accent-soft" : "hover:bg-sunken",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className={cn("block font-medium", d.day_no === selected ? "text-accent-strong" : "text-ink")}>
                    {d.day_no === plan.day_no ? "Өнөөдөр" : `${d.day_no}-р өдөр`}
                  </span>
                  <span className="block text-[12px] text-ink-muted">{formatDayMonth(date)}</span>
                </span>
                {done ? (
                  <CircleCheck className="size-5 text-positive" aria-label="Цээжилсэн" />
                ) : d.total > 0 ? (
                  <span className={cn("tabular text-[13px]", d.known > 0 ? "text-warning" : "text-ink-faint")}>
                    {d.known}/{d.total}
                  </span>
                ) : (
                  <span className="text-[12px] text-ink-faint">Удахгүй</span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
