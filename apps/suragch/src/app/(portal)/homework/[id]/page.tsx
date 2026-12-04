import { formatDateTime, homeworkSkillLabels } from "@eam/db";
import { Badge, cn, focusRing } from "@eam/ui";
import { ExternalLink, MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { z } from "zod";
import { HomeworkStatus, SkillIcon } from "@/components/homework-row";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { getHomeworkItem, getMe, type HomeworkItem } from "@/lib/data";
import { requestNow } from "@/lib/clock";
import { dueLabel, homeworkState } from "@/lib/learning";
import { SubmitForm } from "./submit-form";

export const metadata: Metadata = { title: "Даалгавар" };

export default function HomeworkPage({ params }: PageProps<"/homework/[id]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Даалгавар" back={{ href: "/homework", label: "Даалгавар" }} />
          <Loading className="h-96" />
        </>
      }
    >
      <Homework params={params} />
    </Suspense>
  );
}

async function Homework({ params }: { params: PageProps<"/homework/[id]">["params"] }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ me }, item] = await Promise.all([getMe(), getHomeworkItem(id)]);
  if (!me) return <NotLinked />;
  if (!item) notFound();
  const now = await requestNow();
  const state = homeworkState(item, now);

  return (
    <>
      <PageHeader title={item.title} back={{ href: "/homework", label: "Даалгавар" }} />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
        <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
          <Card title="Даалгавар">
            {item.instructions ? (
              <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{item.instructions}</p>
            ) : (
              <p className="text-[14px] text-ink-muted">Багш нэмэлт заавар бичээгүй байна. Хичээл дээр өгсөн зааврын дагуу хийнэ үү.</p>
            )}
            {item.resource_url ? (
              <a
                href={item.resource_url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "mt-4 inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2.5 text-[14px] font-medium text-ink",
                  "ring-1 ring-line-strong hover:bg-accent-soft",
                  focusRing,
                )}
              >
                <ExternalLink className="size-4" aria-hidden />
                Хавсралт материал
              </a>
            ) : null}
          </Card>

          {state === "reviewed" ? <Review item={item} /> : null}

          <Card title={state === "reviewed" ? "Таны хариулт" : "Хариултаа илгээх"}>
            {item.can_submit ? (
              <SubmitForm
                id={item.id}
                answer={item.answer}
                link={item.link_url}
                submitted={item.status === "submitted"}
                wantsWords={item.skill === "writing"}
              />
            ) : item.answer || item.link_url ? (
              <Answer item={item} />
            ) : (
              <p className="text-[14px] text-ink-muted">Энэ ангийн сургалт дууссан тул илгээх боломжгүй.</p>
            )}
          </Card>
        </div>

        <Card>
          <div className="flex items-center gap-3">
            <SkillIcon skill={item.skill} />
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink">{homeworkSkillLabels[item.skill]}</p>
              <p className="truncate text-[13px] text-ink-muted">{item.course_name}</p>
            </div>
          </div>
          <dl className="mt-5 flex flex-col gap-3 border-t border-line pt-4 text-[14px]">
            <Row label="Хугацаа">
              <span className={cn("font-medium", state === "overdue" ? "text-negative" : "text-ink")}>{dueLabel(item.due_at, now)}</span>
            </Row>
            <Row label="Төлөв">
              {state === "todo" ? <Badge tone="amber">Хийх</Badge> : <HomeworkStatus state={state} score={item.score} maxScore={item.max_score} />}
            </Row>
            {item.max_score ? <Row label="Дээд оноо">{item.max_score}</Row> : null}
            <Row label="Багш">{item.teacher_name ?? "—"}</Row>
            <Row label="Анги">{item.group_code}</Row>
            {item.submitted_at ? <Row label="Илгээсэн">{formatDateTime(item.submitted_at)}</Row> : null}
          </dl>
        </Card>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-right text-ink">{children}</dd>
    </div>
  );
}

function Review({ item }: { item: HomeworkItem }) {
  return (
    <section className="rounded-[28px] bg-accent-soft p-5 sm:p-7">
      <div className="flex items-start gap-4">
        {item.score != null ? (
          <p className="shrink-0 text-[44px] leading-none font-medium text-accent-ink">
            {item.score}
            {item.max_score ? <span className="text-[18px] font-medium text-accent-ink/70">/{item.max_score}</span> : null}
          </p>
        ) : (
          <MessageSquare className="size-8 shrink-0 text-accent-ink" aria-hidden />
        )}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ink">Багшийн дүгнэлт</h2>
          <p className="mt-1 text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{item.feedback ?? "Дүгнэлт бичээгүй."}</p>
          {item.reviewed_at ? <p className="mt-2 text-[12px] text-ink-muted">{formatDateTime(item.reviewed_at)}</p> : null}
        </div>
      </div>
    </section>
  );
}

function Answer({ item }: { item: HomeworkItem }) {
  return (
    <div className="flex flex-col gap-3">
      {item.answer ? <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{item.answer}</p> : null}
      {item.link_url ? (
        <a
          href={item.link_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-[14px] font-medium text-accent hover:underline"
        >
          <ExternalLink className="size-4" aria-hidden />
          Илгээсэн холбоос
        </a>
      ) : null}
    </div>
  );
}
