import { formatDayMonth, formatTime, ubParts, weekdayLabels } from "@eam/db";
import { cn, EmptyState, focusRing, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BodySkeleton } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getClassLessons, type ClassLesson } from "@/lib/data/teaching";

export const metadata: Metadata = { title: "Ангийн хичээл, ирц" };

export default function ClassLessonsPage({ params }: PageProps<"/teacher/classes/[id]/lessons">) {
  return (
    <Suspense fallback={<BodySkeleton height={560} />}>
      <Lessons params={params} />
    </Suspense>
  );
}

async function Lessons({ params }: { params: PageProps<"/teacher/classes/[id]/lessons">["params"] }) {
  const { id } = await params;
  const [, lessons] = await withRole(["teacher"], getClassLessons(id));
  const now = new Date().getTime();
  const coming = lessons.filter((l) => Date.parse(l.ends_at) > now);
  const past = lessons.filter((l) => Date.parse(l.ends_at) <= now).toReversed();

  return (
    <div className="grid gap-6 2xl:grid-cols-2">
      <Panel title="Болсон хичээл" description="Хичээл дээр дарж ирц бүртгэнэ" bodyClassName="p-0">
        <LessonTable
          lessons={past}
          last="Ирц"
          cell={(l) =>
            l.marked ? (
              <span className="tabular">
                {l.attended}/{l.marked}
              </span>
            ) : (
              <Link href={`/sessions/${l.id}`} className="text-[13px] font-medium text-negative hover:underline">
                Ирц бүртгэх
              </Link>
            )
          }
        />
      </Panel>
      <Panel title="Удахгүй болох хичээл" description="Хуваарийг сургалтын алба тохируулна" bodyClassName="p-0">
        <LessonTable lessons={coming} last="Танхим" cell={(l) => l.room_name ?? "—"} />
      </Panel>
    </div>
  );
}

function LessonTable({ lessons, last, cell }: { lessons: ClassLesson[]; last: string; cell: (lesson: ClassLesson) => ReactNode }) {
  if (!lessons.length) return <EmptyState title="Хичээл алга" />;
  return (
    <div className="max-h-[640px] overflow-y-auto">
      <Table>
        <THead>
          <TR>
            <TH>Огноо</TH>
            <TH>Цаг</TH>
            <TH>Сэдэв</TH>
            <TH className="text-right">{last}</TH>
          </TR>
        </THead>
        <TBody>
          {lessons.map((l) => (
            <TR key={l.id} className="hover:bg-paper">
              <TD className="whitespace-nowrap">
                <Link href={`/sessions/${l.id}`} className={cn("rounded font-medium hover:text-accent-strong", focusRing)}>
                  {formatDayMonth(l.starts_at)}
                </Link>
                <span className="block text-[12px] text-ink-muted">{weekdayLabels[ubParts(l.starts_at).weekday]}</span>
              </TD>
              <TD className="tabular text-[13px] text-ink-muted">
                {formatTime(l.starts_at)}–{formatTime(l.ends_at)}
              </TD>
              <TD className="max-w-56 truncate text-[13px]">{l.topic ?? "—"}</TD>
              <TD className="text-right">{cell(l)}</TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </div>
  );
}
