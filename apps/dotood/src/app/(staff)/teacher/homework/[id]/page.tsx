import { formatNumber, fullName, homeworkSkillLabels } from "@eam/db";
import { Badge, buttonClasses, cn, EmptyState, Field, focusRing, Input, linkClasses, Panel, Textarea } from "@eam/ui";
import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { Meter, StudentCell } from "@/components/teaching";
import { withRole } from "@/lib/auth";
import { getHomeworkBoard, type HandIn } from "@/lib/data/teaching";
import { whenLabel } from "@/lib/when";
import { EditHomeworkForm } from "@/views/homework";
import { deleteHomework, reviewHomework } from "../actions";

export const metadata: Metadata = { title: "Даалгавар шалгах" };

export default function HomeworkBoardPage({ params }: PageProps<"/teacher/homework/[id]">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Даалгавар" />
          <BodySkeleton height={560} />
        </>
      }
    >
      <Board params={params} />
    </Suspense>
  );
}

/** One homework: what was set, who handed it in, and the marking. Answers waiting to be marked come first. */
async function Board({ params }: { params: PageProps<"/teacher/homework/[id]">["params"] }) {
  const { id } = await params;
  const [, data] = await withRole(["teacher"], getHomeworkBoard(id));
  if (!data) notFound();
  const { homework: h, students } = data;
  const now = new Date().getTime();
  const waiting = students.filter((s) => s.status === "submitted");
  const reviewed = students.filter((s) => s.status === "reviewed");
  const missing = students.filter((s) => !s.submission_id);

  return (
    <>
      <PageHeader
        title={h.title}
        description={
          <>
            <Link href={`/teacher/classes/${h.group_id}/homework`} className="font-medium text-accent hover:text-accent-strong">
              {h.groups?.code}
            </Link>
            , {homeworkSkillLabels[h.skill].toLowerCase()}. Хугацаа: {whenLabel(h.due_at, now)}
          </>
        }
        actions={
          <>
            <DialogButton label="Засах" title="Даалгавар засах" variant="secondary" size="lg">
              <EditHomeworkForm homework={h} />
            </DialogButton>
            {waiting.length + reviewed.length === 0 ? (
              <DialogButton label="Устгах" title="Даалгаврыг устгах уу?" description="Сурагчдын порталаас мөн арилна." variant="danger" size="sm">
                <ActionForm action={deleteHomework.bind(null, h.id)} submitLabel="Устгах" submitVariant="danger" pendingLabel="Устгаж байна…">
                  <p className="text-[14px] text-ink-muted">Хэн ч хариу илгээгээгүй байна.</p>
                </ActionForm>
              </DialogButton>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel title={`Шалгах хариулт: ${waiting.length}`} bodyClassName="p-0">
            {waiting.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {waiting.map((s) => (
                  <li key={s.student_id} className="px-6 py-5">
                    <Answer handIn={s} now={now} />
                    <ReviewForm handIn={s} maxScore={h.max_score} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title={reviewed.length ? "Бүгдийг шалгачихлаа" : "Хариу хараахан ирээгүй байна"} className="pt-4" />
            )}
          </Panel>

          {reviewed.length ? (
            <Panel title={`Дүгнэсэн: ${reviewed.length}`} bodyClassName="p-0">
              <ul className="divide-y divide-line border-t border-line">
                {reviewed.map((s) => (
                  <li key={s.student_id}>
                    <details className="group">
                      <summary className={cn("flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-3 hover:bg-paper", focusRing)}>
                        <span className="min-w-0 truncate text-[14px] font-medium">{fullName(s)}</span>
                        <span className="tabular shrink-0 text-[14px]">
                          {s.score === null ? "Сэтгэгдэлтэй" : `${formatNumber(s.score, 1).replace(/\.0$/, "")}${h.max_score ? `/${h.max_score}` : ""}`}
                        </span>
                      </summary>
                      <div className="px-6 pb-5">
                        <Answer handIn={s} now={now} />
                        <ReviewForm handIn={s} maxScore={h.max_score} />
                      </div>
                    </details>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>

        <div className="flex flex-col gap-6 xl:self-start">
          <Panel title="Даалгавар">
            <p className="text-[14px] leading-relaxed whitespace-pre-wrap">{h.instructions ?? "Нэмэлт заавар бичээгүй."}</p>
            {h.resource_url ? (
              <a href={h.resource_url} target="_blank" rel="noopener noreferrer" className={cn(buttonClasses({ variant: "secondary", size: "sm" }), "mt-4")}>
                <ExternalLink aria-hidden />
                Материал нээх
              </a>
            ) : null}
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-[13px] text-ink-muted">Илгээсэн сурагч</p>
              <Meter value={students.length - missing.length} max={students.length} />
            </div>
          </Panel>
          {missing.length ? (
            <Panel title={`Илгээгээгүй: ${missing.length}`}>
              <ul className="flex flex-col gap-3">
                {missing.map((s) => (
                  <li key={s.student_id}>
                    <StudentCell id={s.student_id} person={s} detail={s.code} />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}

function Answer({ handIn: s, now }: { handIn: HandIn; now: number }) {
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <StudentCell id={s.student_id} person={s} detail={s.submitted_at ? whenLabel(s.submitted_at, now) : undefined} />
        {s.is_late ? <Badge tone="amber">Хоцорсон</Badge> : null}
      </div>
      {s.answer ? (
        <p className="mt-4 max-h-96 overflow-y-auto rounded-xl bg-paper px-4 py-3 text-[15px] leading-relaxed break-words whitespace-pre-wrap">{s.answer}</p>
      ) : null}
      {s.link_url ? (
        <a href={s.link_url} target="_blank" rel="noopener noreferrer" className={cn(linkClasses, "mt-3 inline-flex max-w-full items-center gap-1.5")}>
          <ExternalLink className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{s.link_url}</span>
        </a>
      ) : null}
    </>
  );
}

function ReviewForm({ handIn: s, maxScore }: { handIn: HandIn; maxScore: number | null }) {
  if (!s.submission_id) return null;
  return (
    <ActionForm action={reviewHomework.bind(null, s.submission_id)} submitLabel={s.status === "reviewed" ? "Дахин дүгнэх" : "Дүгнэх"} className="mt-4">
      <div className="grid gap-3 sm:grid-cols-[110px_minmax(0,1fr)]">
        <Field label={maxScore ? `Оноо (${maxScore})` : "Оноо"} htmlFor={`score-${s.submission_id}`}>
          <Input id={`score-${s.submission_id}`} name="score" type="number" min={0} max={maxScore ?? 1000} step="0.5" defaultValue={s.score ?? ""} />
        </Field>
        <Field label="Сэтгэгдэл" htmlFor={`feedback-${s.submission_id}`}>
          <Textarea
            id={`feedback-${s.submission_id}`}
            name="feedback"
            rows={2}
            maxLength={4000}
            defaultValue={s.feedback ?? ""}
            placeholder="Юуг сайн хийсэн, юуг засах вэ"
            className="min-h-10"
          />
        </Field>
      </div>
    </ActionForm>
  );
}
