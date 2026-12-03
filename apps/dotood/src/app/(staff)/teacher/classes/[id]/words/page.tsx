import { formatNumber, ubParts } from "@eam/db";
import { buttonClasses, EmptyState, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { Meter, StudentCell, WeekSquares } from "@/components/teaching";
import { withRole } from "@/lib/auth";
import { getClassProgress, getClassWordPlan, getClassWords } from "@/lib/data/teaching";
import { param, type SearchParams } from "@/lib/data/util";

export const metadata: Metadata = { title: "Ангийн цээжилсэн үг" };

type Props = PageProps<"/teacher/classes/[id]/words">;

export default function ClassWordsPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<BodySkeleton height={560} />}>
      <ClassWords params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ClassWords({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  const { id } = await params;
  const [, [plan, students]] = await withRole(["teacher"], Promise.all([getClassWordPlan(id), getClassProgress(id)]));
  if (!plan) {
    return (
      <Panel>
        <EmptyState title="Энэ хөтөлбөрт өдрийн үг байхгүй">Үгийн санг сургалтын алба хөтөлбөрт холбоно.</EmptyState>
      </Panel>
    );
  }
  const weekday = ubParts(new Date().getTime()).weekday;
  const doneToday = students.filter((s) => s.word_week[6]).length;
  const ranked = students.toSorted((a, b) => b.words_today - a.words_today || b.words_known - a.words_known);

  return (
    <div className="flex flex-col gap-6">
      <StatStrip
        className="sm:grid-cols-3 xl:grid-cols-3"
        stats={[
          { label: "Үгийн хөтөлбөр", value: `${plan.day_no}-р өдөр`, note: `${plan.deck_name}, нийт ${plan.total_days} өдөр` },
          { label: "Өнөөдөр цээжилсэн", value: `${doneToday}/${students.length}`, note: "Өдрийн үгээ дуусгасан сурагч" },
          {
            label: "Дундаж үгийн сан",
            value: students.length ? formatNumber(students.reduce((sum, s) => sum + s.words_known, 0) / students.length) : "—",
            note: "Нэг сурагчийн цээжилсэн үг",
          },
        ]}
      />
      <div className="grid gap-6 2xl:grid-cols-2">
        <Panel title="Сурагчдын ахиц" bodyClassName="p-0">
          <Table>
            <THead>
              <TR>
                <TH>Сурагч</TH>
                <TH>Өнөөдрийн үг</TH>
                <TH>7 хоног</TH>
                <TH className="text-right">Нийт</TH>
              </TR>
            </THead>
            <TBody>
              {ranked.map((s) => (
                <TR key={s.student_id} className="hover:bg-paper">
                  <TD className="min-w-52 py-2.5">
                    <StudentCell id={s.student_id} person={s} detail={s.word_streak > 1 ? `${s.word_streak} өдөр дараалсан` : undefined} />
                  </TD>
                  <TD>
                    <Meter value={s.words_today} max={plan.words_per_day} />
                  </TD>
                  <TD>
                    <WeekSquares week={s.word_week} weekday={weekday} />
                  </TD>
                  <TD className="tabular text-right font-semibold">{formatNumber(s.words_known)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </Panel>
        <Suspense fallback={<BodySkeleton height={560} />}>
          <DayWords classId={id} students={students.length} today={plan.day_no} loaded={plan.days_loaded} searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

/** One day's words, the least known first: what to go over in the lesson. */
async function DayWords({
  classId,
  students,
  today,
  loaded,
  searchParams,
}: {
  classId: string;
  students: number;
  today: number;
  loaded: number;
  searchParams: Promise<SearchParams>;
}) {
  const asked = Number(param(await searchParams, "day"));
  const day = Number.isInteger(asked) && asked >= 1 && asked <= Math.max(loaded, 1) ? asked : Math.max(1, Math.min(today, loaded));
  const words = (await getClassWords(classId, day)).toSorted((a, b) => a.known - b.known || b.learning - a.learning || a.seq - b.seq);
  const href = (d: number) => `/teacher/classes/${classId}/words?day=${d}`;
  return (
    <Panel
      title={`${day}-р өдрийн үгс`}
      description="Цөөн сурагч цээжилсэн үг эхэндээ"
      actions={
        <>
          {day > 1 ? (
            <Link href={href(day - 1)} scroll={false} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              Өмнөх
            </Link>
          ) : null}
          {day < loaded ? (
            <Link href={href(day + 1)} scroll={false} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              Дараах
            </Link>
          ) : null}
        </>
      }
      bodyClassName="p-0"
    >
      {words.length ? (
        <div className="max-h-[640px] overflow-y-auto">
          <Table>
            <THead>
              <TR>
                <TH>Үг</TH>
                <TH>Утга</TH>
                <TH>Цээжилсэн</TH>
              </TR>
            </THead>
            <TBody>
              {words.map((w) => (
                <TR key={w.seq}>
                  <TD className="py-2">
                    <span className="block font-semibold">{w.word}</span>
                    <span className="block text-[12px] text-ink-muted">{[w.part_of_speech, w.phonetic].filter(Boolean).join(" ")}</span>
                  </TD>
                  <TD className="text-[13px]">{w.meaning}</TD>
                  <TD>
                    <Meter value={w.known} max={students} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      ) : (
        <EmptyState title="Энэ өдрийн үг ороогүй байна">Үгийн санг сургалтын алба нэмнэ.</EmptyState>
      )}
    </Panel>
  );
}
