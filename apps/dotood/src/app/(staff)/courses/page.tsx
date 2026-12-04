import { courseStages, stageMonths, stagesLabel } from "@eam/core";
import { formatMNT, levelLabels, options, programLabels } from "@eam/db";
import { Badge, Field, Input, Panel, Select, Skeleton, Table, TBody, TD, TH, THead, TR, Textarea } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { isManager, requireUser } from "@/lib/auth";
import { must } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";
import { createCourse, updateCourse } from "./actions";

export const metadata: Metadata = { title: "Хөтөлбөрүүд" };

export default function CoursesPage() {
  return (
    <>
      <PageHeader title="Хөтөлбөрүүд" description="Академийн сургалтын хөтөлбөр, үргэлжлэх хугацаа, төлбөр. Үнийн өөрчлөлт зөвхөн шинэ элсэлтэд үйлчилнэ." />
      <Suspense fallback={<Skeleton className="h-[560px] rounded-[10px]" />}>
        <Courses />
      </Suspense>
    </>
  );
}

async function Courses() {
  const user = await requireUser();
  const supabase = await createClient();
  const [courses, groups] = await Promise.all([
    supabase.from("courses").select("*").order("is_active", { ascending: false }).order("program").order("code"),
    supabase.from("groups").select("course_id, status").in("status", ["active", "planned"]),
  ]);
  const running = new Map<string, number>();
  for (const g of must(groups)) running.set(g.course_id, (running.get(g.course_id) ?? 0) + 1);
  const manager = isManager(user.role);

  return (
    <div>
      <Panel
        title="Бүх хөтөлбөр"
        description="Үнэ дээр дарж засна."
        actions={
          manager ? (
            <DialogButton label="Хөтөлбөр нэмэх" title="Хөтөлбөр нэмэх" size="md">
              <ActionForm action={createCourse} submitLabel="Нэмэх">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Код" htmlFor="code">
                    <Input id="code" name="code" required placeholder="IELTS-W" />
                  </Field>
                  <Field label="Төрөл" htmlFor="program">
                    <Select id="program" name="program" defaultValue="general">
                      {options(programLabels).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="Нэр" htmlFor="name">
                  <Input id="name" name="name" required />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Түвшин" htmlFor="level">
                    <Select id="level" name="level" defaultValue="">
                      <option value="">Бүх түвшин</option>
                      {options(levelLabels).map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Үнэ (₮)" htmlFor="price">
                    <Input id="price" name="price" type="number" min={0} step={1} required />
                  </Field>
                  <Field label="Хичээлийн тоо" htmlFor="total_sessions">
                    <Input id="total_sessions" name="total_sessions" type="number" min={1} required defaultValue={24} />
                  </Field>
                  <Field label="Нэг хичээл (мин)" htmlFor="session_minutes">
                    <Input id="session_minutes" name="session_minutes" type="number" min={15} step={15} required defaultValue={90} />
                  </Field>
                </div>
                <Field label="Тайлбар" htmlFor="description">
                  <Textarea id="description" name="description" className="min-h-16" />
                </Field>
              </ActionForm>
            </DialogButton>
          ) : null
        }
        bodyClassName="p-0"
      >
        <Table>
          <THead>
            <TR>
              <TH>Хөтөлбөр</TH>
              <TH>Төрөл</TH>
              <TH className="text-right">Хичээл</TH>
              <TH className="text-right">Анги</TH>
              <TH className="text-right">Төлбөр</TH>
            </TR>
          </THead>
          <TBody>
            {must(courses).map((c) => (
              <TR key={c.id} className={c.is_active ? "" : "opacity-60"}>
                <TD>
                  <span className="font-medium">{c.name}</span>
                  <span className="tabular block text-xs text-ink-muted">
                    {c.code}
                    {c.level ? `, ${levelLabels[c.level]}` : ""}
                    {c.is_active ? "" : ", идэвхгүй"}
                  </span>
                  {courseStages(c.stages).length ? <span className="mt-0.5 block text-[13px] text-ink">{stagesLabel(courseStages(c.stages))}</span> : null}
                </TD>
                <TD>
                  <Badge tone="blue">{programLabels[c.program]}</Badge>
                </TD>
                <TD className="tabular text-right text-[13px]">
                  {courseStages(c.stages).length ? `${stageMonths(courseStages(c.stages))} сар` : `${c.total_sessions} × ${c.session_minutes} мин`}
                </TD>
                <TD className="tabular text-right">
                  <Link href={`/groups?program=${c.program}`} className="hover:underline">
                    {running.get(c.id) ?? 0}
                  </Link>
                </TD>
                <TD className="tabular text-right font-medium">
                  {manager ? (
                    <DialogButton
                      label={formatMNT(c.price)}
                      title={c.name}
                      description="Үнийн өөрчлөлт зөвхөн шинэ элсэлтэд үйлчилнэ."
                      size="sm"
                      triggerClassName="cursor-pointer rounded font-medium hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
                    >
                      <ActionForm action={updateCourse.bind(null, c.id)} submitLabel="Хадгалах">
                        <Field label="Үнэ (₮)" htmlFor={`price-${c.id}`}>
                          <Input id={`price-${c.id}`} name="price" type="number" min={0} step={1} defaultValue={c.price} />
                        </Field>
                        <label className="flex items-center gap-2 text-[14px]">
                          <input type="checkbox" name="is_active" defaultChecked={c.is_active} className="size-4 accent-accent" />
                          Идэвхтэй (шинэ анги нээхэд сонгогдоно)
                        </label>
                      </ActionForm>
                    </DialogButton>
                  ) : (
                    formatMNT(c.price)
                  )}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Panel>
    </div>
  );
}
