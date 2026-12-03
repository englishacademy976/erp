import { formatPercent } from "@eam/db";
import { CircleCheck } from "lucide-react";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { HomeworkRow } from "@/components/homework-row";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { getHomework, getMe, type Homework } from "@/lib/data";
import { requestNow } from "@/lib/clock";
import { homeworkState } from "@/lib/learning";

export const metadata: Metadata = { title: "Даалгавар" };

export default function HomeworkListPage() {
  return (
    <>
      <PageHeader title="Даалгавар" description="Ангийн багшийн өгсөн даалгавар. Хугацаандаа илгээвэл +10 XP." />
      <Suspense fallback={<Loading className="h-96" />}>
        <HomeworkList />
      </Suspense>
    </>
  );
}

async function HomeworkList() {
  const [{ me }, homework] = await Promise.all([getMe(), getHomework()]);
  if (!me) return <NotLinked />;
  const now = await requestNow();
  const byDue = (a: Homework, b: Homework) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
  const open = homework.filter((h) => ["todo", "overdue"].includes(homeworkState(h, now))).sort(byDue);
  const waiting = homework.filter((h) => h.status === "submitted");
  const marked = homework.filter((h) => h.status === "reviewed");
  const handedIn = homework.filter((h) => h.submitted_at);
  const onTime = handedIn.filter((h) => new Date(h.submitted_at!).getTime() <= new Date(h.due_at).getTime()).length;

  if (!homework.length) {
    return (
      <Card>
        <p className="text-[15px] font-semibold text-ink">Даалгавар алга</p>
        <p className="mt-1 text-[14px] text-ink-muted">Багш даалгавар өгөхөд энд гарч ирнэ.</p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
        <Section title="Хийх" count={open.length} empty="Хийх даалгавар алга. Бүгдийг илгээсэн байна.">
          {open.map((h) => (
            <HomeworkRow key={h.id} homework={h} now={now} />
          ))}
        </Section>
        {waiting.length ? (
          <Section title="Дүгнэлт хүлээж буй" count={waiting.length}>
            {waiting.map((h) => (
              <HomeworkRow key={h.id} homework={h} now={now} />
            ))}
          </Section>
        ) : null}
        {marked.length ? (
          <Section title="Дүгнэгдсэн" count={marked.length}>
            {marked.map((h) => (
              <HomeworkRow key={h.id} homework={h} now={now} />
            ))}
          </Section>
        ) : null}
      </div>
      <Card title="Миний үзүүлэлт">
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-[12px] text-ink-muted">Илгээсэн</dt>
            <dd className="tabular mt-0.5 text-[24px] font-bold text-ink">
              {handedIn.length}
              <span className="text-[14px] font-medium text-ink-faint">/{homework.length}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-ink-muted">Хугацаандаа</dt>
            <dd className="tabular mt-0.5 text-[24px] font-bold text-accent-strong">
              {handedIn.length ? formatPercent((onTime / handedIn.length) * 100, 0) : "—"}
            </dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}

function Section({ title, count, empty, children }: { title: string; count: number; empty?: string; children: ReactNode }) {
  return (
    <Card title={`${title} (${count})`}>
      {count ? (
        <ul className="flex flex-col">{children}</ul>
      ) : (
        <p className="flex items-center gap-2 text-[14px] text-ink-muted">
          <CircleCheck className="size-4 text-positive" aria-hidden />
          {empty}
        </p>
      )}
    </Card>
  );
}
