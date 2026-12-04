import { formatNumber, formatPercent, ubParts } from "@eam/db";
import { Badge, EmptyState, linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { Meter, StudentCell, WeekSquares } from "@/components/teaching";
import { withRole } from "@/lib/auth";
import { getClass, getClassProgress, type ClassStudent } from "@/lib/data/teaching";

export const metadata: Metadata = { title: "Ангийн сурагчид" };

export default function ClassPage({ params }: PageProps<"/teacher/classes/[id]">) {
  return (
    <Suspense fallback={<BodySkeleton height={560} />}>
      <Students params={params} />
    </Suspense>
  );
}

/** Under 70% attendance (after a few lessons) or two missed deadlines: worth a word with the student or their family. */
const lowAttendance = (s: ClassStudent) => s.lessons >= 4 && s.attended / s.lessons < 0.7;
const needsAttention = (s: ClassStudent) => lowAttendance(s) || s.homework_missing >= 2;

const total = (students: ClassStudent[], pick: (s: ClassStudent) => number) => students.reduce((sum, s) => sum + pick(s), 0);

async function Students({ params }: { params: PageProps<"/teacher/classes/[id]">["params"] }) {
  const { id } = await params;
  const [user, [students, group]] = await withRole(["teacher"], Promise.all([getClassProgress(id), getClass(id)]));
  const own = group?.teacher_id === user.teacherId;
  const weekday = ubParts(new Date().getTime()).weekday;
  const lessons = total(students, (s) => s.lessons);
  const assigned = total(students, (s) => s.homework_set);
  const flagged = students.filter(needsAttention).length;

  return (
    <div className="flex flex-col gap-6">
      <StatStrip
        className="sm:grid-cols-4 xl:grid-cols-4"
        stats={[
          { label: "Сурагч", value: students.length, note: flagged ? `${flagged} сурагчид анхаарах` : "Бүгд хэвийн", tone: flagged ? "negative" : "neutral" },
          { label: "Ирц", value: lessons ? formatPercent((total(students, (s) => s.attended) / lessons) * 100, 0) : "—", note: "Ангийн дундаж" },
          {
            label: "Даалгавар илгээсэн",
            value: assigned ? formatPercent((total(students, (s) => s.homework_done) / assigned) * 100, 0) : "—",
            note: `${total(students, (s) => s.homework_to_review)} шалгах үлдсэн`,
          },
          { label: "7 хоногийн XP", value: formatNumber(total(students, (s) => s.xp_week)), note: "Анги нийлээд" },
        ]}
      />
      <Panel
        title="Сурагчид"
        description="Нэр дээр дарж сурагчийн дэлгэрэнгүйг нээнэ"
        actions={
          own ? (
            <Link href={`/teacher/classes/${id}/access`} className={linkClasses}>
              Сурагч нэмэх, эрх олгох
            </Link>
          ) : null
        }
        bodyClassName="p-0"
      >
        {students.length ? (
          <Table>
            <THead>
              <TR>
                <TH>Сурагч</TH>
                <TH>Ирц</TH>
                <TH>Гэрийн даалгавар</TH>
                <TH>Цээжилсэн үг</TH>
                <TH className="text-right">XP</TH>
              </TR>
            </THead>
            <TBody>
              {students.map((s) => (
                <TR key={s.student_id} className="hover:bg-paper">
                  <TD className="min-w-56 py-2.5">
                    <StudentCell id={s.student_id} person={s} detail={s.code} />
                  </TD>
                  <TD>
                    {s.lessons ? (
                      <Meter value={s.attended} max={s.lessons} label={formatPercent((s.attended / s.lessons) * 100, 0)} low={lowAttendance(s)} />
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                  </TD>
                  <TD>
                    <div className="flex items-center gap-3">
                      <Meter value={s.homework_done} max={s.homework_set} low={s.homework_missing >= 2} />
                      {s.homework_to_review ? <Badge tone="green">{s.homework_to_review} шалгах</Badge> : null}
                    </div>
                  </TD>
                  <TD>
                    <div className="flex items-center gap-3">
                      <WeekSquares week={s.word_week} weekday={weekday} />
                      <span className="tabular text-[13px] whitespace-nowrap text-ink-muted">{formatNumber(s.words_known)} үг</span>
                    </div>
                  </TD>
                  <TD className="text-right">
                    <span className="tabular block font-semibold">{formatNumber(s.xp)}</span>
                    <span className="block text-[12px] whitespace-nowrap text-ink-muted">{s.xp_level}-р түвшин</span>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="Ангид сурагч алга">{own ? "Сурагчдынхаа Gmail-ийг бүртгээд эрх олгоно уу." : null}</EmptyState>
        )}
      </Panel>
    </div>
  );
}
