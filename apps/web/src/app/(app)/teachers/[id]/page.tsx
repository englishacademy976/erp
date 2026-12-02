import {
  employmentLabels,
  formatDate,
  formatDayMonth,
  formatMNT,
  formatNumber,
  formatTime,
  minutesOf,
  options,
  programLabels,
  ubToday,
  weekdayLabels,
  workLogLabels,
} from "@eam/db";
import { Button, Field, Input, Panel, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { ChartTable } from "@/components/charts/chart-table";
import { ColumnChart } from "@/components/charts/lazy";
import { SERIES_COLORS } from "@/components/charts/format";
import { PageHeader } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { TeacherFields } from "@/components/teacher-fields";
import { isManager, isStaff, requireUser } from "@/lib/auth";
import { getTeacher } from "@/lib/data/teachers";
import { addShift, addWorkLog, deleteShift, deleteWorkLog, updateTeacher } from "../actions";

export const metadata: Metadata = { title: "Багш" };

const h = (n: number) => formatNumber(n, 1).replace(/\.0$/, "");

export default function TeacherPage({ params }: PageProps<"/teachers/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[640px] rounded-[10px]" />}>
      <TeacherDetail params={params} />
    </Suspense>
  );
}

async function TeacherDetail({ params }: { params: Promise<{ id: string }> }) {
  const [user, { id }] = await Promise.all([requireUser(), params]);
  if (!isStaff(user.role) && user.teacherId !== id) redirect("/?denied=1");
  const data = await getTeacher(id);
  if (!data) notFound();
  const { teacher: t, shifts, logs, upcoming, monthly, groups, branches } = data;
  const manager = isManager(user.role);
  const current = monthly.at(-1) ?? { teaching: 0, extra: 0 };
  const weeklyShiftHours = shifts.reduce((sum, s) => sum + (minutesOf(s.end_time) - minutesOf(s.start_time)) / 60, 0);

  return (
    <>
      <PageHeader
        title={
          <span className="flex items-center gap-3">
            <span aria-hidden className="size-3.5 rounded-full" style={{ background: t.color }} />
            {t.full_name}
          </span>
        }
        description={`${employmentLabels[t.employment]} багш, ${t.specialties.map((p) => programLabels[p]).join(", ")}. ${t.branches?.name ?? ""}`}
        actions={
          manager ? (
            <DialogButton label="Мэдээлэл засах" title={t.full_name} description="Багшийн мэдээлэл, цагийн хөлс" variant="secondary" size="lg">
              <ActionForm action={updateTeacher.bind(null, t.id)} submitLabel="Хадгалах">
                <TeacherFields teacher={t} branches={branches} />
              </ActionForm>
            </DialogButton>
          ) : null
        }
      />

      <StatStrip
        className="mb-6 xl:grid-cols-5"
        stats={[
          { label: "Энэ сард заасан", value: `${h(current.teaching)} цаг` },
          { label: "Нэмэлт цаг", value: `${h(current.extra)} цаг` },
          { label: "Цалингийн тооцоо", value: formatMNT((current.teaching + current.extra) * t.hourly_rate), note: `${formatMNT(t.hourly_rate)} / цаг` },
          { label: "7 хоногийн ажлын цаг", value: `${h(weeklyShiftHours)} цаг`, note: `${shifts.length} ээлж` },
          { label: "Идэвхтэй анги", value: groups.length },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            title="Ажиллах цагийн хуваарь"
            description="Багш академид ажиллах долоо хоногийн тогтмол цаг. Хичээлийн хуваарь эдгээр цагт багтах ёстой."
            actions={
              manager ? (
                <DialogButton label="Ээлж нэмэх" title="Ажлын ээлж нэмэх" description={t.full_name} variant="link" size="md">
                  <ActionForm action={addShift.bind(null, t.id)} submitLabel="Нэмэх">
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field label="Гараг" htmlFor="weekday">
                        <Select id="weekday" name="weekday" defaultValue="1">
                          {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                            <option key={d} value={d}>
                              {weekdayLabels[d]}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Эхлэх" htmlFor="shift_start">
                        <Input id="shift_start" name="start_time" type="time" required defaultValue="09:00" step={900} />
                      </Field>
                      <Field label="Дуусах" htmlFor="shift_end">
                        <Input id="shift_end" name="end_time" type="time" required defaultValue="18:00" step={900} />
                      </Field>
                    </div>
                  </ActionForm>
                </DialogButton>
              ) : null
            }
          >
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 2xl:grid-cols-7">
              {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                const dayShifts = shifts.filter((s) => s.weekday === d);
                return (
                  <div key={d} className="rounded-md border border-line p-2.5">
                    <p className="text-[13px] font-medium text-ink">{weekdayLabels[d]}</p>
                    <ul className="mt-2 flex flex-col gap-1.5">
                      {dayShifts.length ? (
                        dayShifts.map((s) => (
                          <li key={s.id} className="flex items-center justify-between gap-1 rounded bg-accent-soft px-1.5 py-1 text-xs text-accent">
                            <span className="tabular">
                              {formatTime(s.start_time)}–{formatTime(s.end_time)}
                            </span>
                            {manager ? (
                              <form action={deleteShift.bind(null, s.id)}>
                                <button type="submit" className="grid size-4 place-items-center rounded hover:bg-accent/15" title="Устгах">
                                  <X className="size-3" aria-hidden />
                                  <span className="sr-only">Ээлж устгах</span>
                                </button>
                              </form>
                            ) : null}
                          </li>
                        ))
                      ) : (
                        <li className="text-xs text-ink-faint">Амралт</li>
                      )}
                    </ul>
                  </div>
                );
              })}
            </div>
          </Panel>

          <Panel title="Сар бүрийн цаг" description="Сүүлийн 6 сар, заасан ба нэмэлт цаг">
            <ColumnChart
              data={monthly}
              xKey="month"
              xFormat="month"
              format="hours"
              height={220}
              series={[
                { key: "teaching", label: "Заасан", color: SERIES_COLORS[0] },
                { key: "extra", label: "Нэмэлт", color: SERIES_COLORS[1] },
              ]}
            />
            <ChartTable
              data={monthly}
              xKey="month"
              xFormat="month"
              format="hours"
              columns={[
                { key: "teaching", label: "Заасан" },
                { key: "extra", label: "Нэмэлт" },
              ]}
            />
          </Panel>

          <Panel title="Ойрын хичээлүүд" bodyClassName="p-0">
            <Table>
              <TBody>
                {upcoming.map((s) => (
                  <TR key={s.id}>
                    <TD className="tabular whitespace-nowrap">
                      {formatDayMonth(s.starts_at)}, {formatTime(s.starts_at)}–{formatTime(s.ends_at)}
                    </TD>
                    <TD>
                      <Link href={`/sessions/${s.id}`} className="font-medium hover:underline">
                        {s.groups?.code}
                      </Link>
                    </TD>
                    <TD className="text-ink-muted">{s.rooms?.name}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Panel>
        </div>

        <div className="flex flex-col gap-6">
          <Panel
            title="Нэмэлт цаг"
            description="Хичээл бэлтгэл, хурал, орлон заалт. Цалинд тооцогдоно."
            actions={
              manager ? (
                <DialogButton label="Нэмэх" title="Нэмэлт цаг бүртгэх" description={t.full_name} variant="link" size="md">
                  <ActionForm action={addWorkLog.bind(null, t.id)} submitLabel="Бүртгэх">
                    <div className="grid grid-cols-2 gap-3">
                      <Field label="Огноо" htmlFor="work_date">
                        <Input id="work_date" name="work_date" type="date" required defaultValue={ubToday()} />
                      </Field>
                      <Field label="Цаг" htmlFor="hours">
                        <Input id="hours" name="hours" type="number" min={0.25} max={24} step={0.25} required defaultValue={1} />
                      </Field>
                      <Field label="Төрөл" htmlFor="kind" className="col-span-2">
                        <Select id="kind" name="kind" defaultValue="prep">
                          {options(workLogLabels).map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Тайлбар" htmlFor="note" className="col-span-2">
                        <Input id="note" name="note" />
                      </Field>
                    </div>
                  </ActionForm>
                </DialogButton>
              ) : null
            }
            bodyClassName="p-0"
          >
            <div className="max-h-96 overflow-y-auto">
              <Table>
                <THead>
                  <TR>
                    <TH>Огноо</TH>
                    <TH>Төрөл</TH>
                    <TH className="text-right">Цаг</TH>
                    {manager ? <TH /> : null}
                  </TR>
                </THead>
                <TBody>
                  {logs.map((l) => (
                    <TR key={l.id}>
                      <TD className="tabular">{formatDate(l.work_date)}</TD>
                      <TD className="text-[13px]">
                        {workLogLabels[l.kind]}
                        {l.note ? <span className="block text-xs text-ink-muted">{l.note}</span> : null}
                      </TD>
                      <TD className="tabular text-right">{h(Number(l.hours))}</TD>
                      {manager ? (
                        <TD className="w-10 text-right">
                          <form action={deleteWorkLog.bind(null, l.id)}>
                            <Button type="submit" variant="ghost" size="sm" className="px-1.5" title="Устгах">
                              <X aria-hidden />
                              <span className="sr-only">Устгах</span>
                            </Button>
                          </form>
                        </TD>
                      ) : null}
                    </TR>
                  ))}
                </TBody>
              </Table>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}
