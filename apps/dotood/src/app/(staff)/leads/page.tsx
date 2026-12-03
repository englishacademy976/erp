import { formatDate, leadSourceLabels, leadStageLabels, levelLabels, options, programLabels, ubToday, type Enums } from "@eam/db";
import { Badge, Field, Input, Panel, Select, Skeleton, buttonClasses, cn } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { ADMISSIONS, requireRole } from "@/lib/auth";
import { must } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";
import { convertLead, updateLead } from "./actions";

export const metadata: Metadata = { title: "Элсэлт" };

const BOARD: Enums<"lead_stage">[] = ["new", "contacted", "placement_test", "trial"];

export default function LeadsPage() {
  return (
    <>
      <PageHeader
        title="Элсэлт"
        description="Сонирхогчдыг шинэ хүсэлтээс элсэх хүртэл дагана. Хойшлуулсан холбогдох өдөр улаанаар харагдана."
        actions={
          <Link href="/leads/new" className={buttonClasses()}>
            Хүсэлт нэмэх
          </Link>
        }
      />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-xl" />}>
        <Board />
      </Suspense>
    </>
  );
}

async function Board() {
  await requireRole(ADMISSIONS);
  const supabase = await createClient();
  const leads = must(
    await supabase.from("leads").select("*").order("next_follow_up", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }),
  );
  const today = ubToday();
  const closed = leads.filter((l) => l.stage === "enrolled" || l.stage === "lost");
  const enrolled = closed.filter((l) => l.stage === "enrolled").length;
  const conversion = closed.length ? Math.round((enrolled / closed.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="-mx-4 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {BOARD.map((stage) => {
          const items = leads.filter((l) => l.stage === stage);
          return (
            <section key={stage} className="flex w-[290px] shrink-0 flex-col rounded-xl border border-line bg-sunken/70 2xl:w-auto 2xl:flex-1">
              <header className="flex items-center justify-between px-4 pt-4 pb-3">
                <h2 className="text-[15px] font-semibold text-ink">{leadStageLabels[stage]}</h2>
                <span className="tabular text-[13px] text-ink-muted">{items.length}</span>
              </header>
              <ul className="flex max-h-[640px] flex-col gap-2 overflow-y-auto px-2 pb-2">
                {items.map((l) => {
                  const overdue = l.next_follow_up && l.next_follow_up < today;
                  return (
                    <li key={l.id} className="rounded-lg border border-line bg-surface p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                        <p className="text-sm font-medium text-ink">{l.full_name}</p>
                        {l.interest ? <Badge tone="blue">{programLabels[l.interest]}</Badge> : null}
                      </div>
                      <p className="tabular mt-0.5 text-xs text-ink-muted">
                        {l.phone}, {leadSourceLabels[l.source]}
                      </p>
                      {l.next_follow_up ? (
                        <p className={cn("mt-1 text-xs", overdue ? "font-medium text-negative" : "text-ink-muted")}>
                          {overdue ? "Хоцорсон: " : "Холбогдох: "}
                          {formatDate(l.next_follow_up)}
                        </p>
                      ) : null}
                      {l.placement_level ? <p className="mt-1 text-xs text-ink-muted">Түвшин: {levelLabels[l.placement_level]}</p> : null}
                      {l.note ? <p className="mt-1 text-xs text-ink-muted">{l.note}</p> : null}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <DialogButton label="Шинэчлэх" title={l.full_name} description={`${l.phone}, ${leadSourceLabels[l.source]}`} variant="link" size="sm">
                          <ActionForm action={updateLead.bind(null, l.id)} submitLabel="Хадгалах">
                            <Field label="Үе шат" htmlFor={`stage-${l.id}`}>
                              <Select id={`stage-${l.id}`} name="stage" defaultValue={l.stage}>
                                {options(leadStageLabels).map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.label}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Түвшин тогтоосон дүн" htmlFor={`level-${l.id}`}>
                              <Select id={`level-${l.id}`} name="placement_level" defaultValue={l.placement_level ?? ""}>
                                <option value="">Тогтоогоогүй</option>
                                {options(levelLabels).map((o) => (
                                  <option key={o.value} value={o.value}>
                                    {o.label}
                                  </option>
                                ))}
                              </Select>
                            </Field>
                            <Field label="Дараа холбогдох өдөр" htmlFor={`follow-${l.id}`}>
                              <Input id={`follow-${l.id}`} name="next_follow_up" type="date" defaultValue={l.next_follow_up ?? ""} />
                            </Field>
                          </ActionForm>
                        </DialogButton>
                        <a href={`tel:${l.phone}`} className="text-[13px] text-ink-muted hover:text-ink">
                          Залгах
                        </a>
                      </div>
                      {stage === "placement_test" || stage === "trial" ? (
                        <form action={convertLead.bind(null, l.id)} className="mt-2">
                          <button type="submit" className={buttonClasses({ size: "sm", className: "w-full" })}>
                            Суралцагч болгох
                          </button>
                        </form>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <div>
        <Panel
          title="Шийдвэрлэсэн"
          description={`${enrolled} элссэн, ${closed.length - enrolled} татгалзсан. Элсэлтийн хувь ${conversion}%.`}
          bodyClassName="p-0"
        >
          <ul className="max-h-80 divide-y divide-line overflow-y-auto">
            {closed.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-[13px]">
                <span>
                  <span className="font-medium text-ink">{l.full_name}</span>
                  <span className="ml-2 text-ink-muted">{l.interest ? programLabels[l.interest] : ""}</span>
                </span>
                {l.student_id ? (
                  <Link href={`/students/${l.student_id}`} className="text-positive hover:underline">
                    {leadStageLabels[l.stage]}
                  </Link>
                ) : (
                  <span className={l.stage === "enrolled" ? "text-positive" : "text-ink-muted"}>{leadStageLabels[l.stage]}</span>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
