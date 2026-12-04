"use client";

import { formatDayMonth, isoWeekday, weekdayLabels, weekdayShort } from "@eam/db";
import { Button, cn, Field, focusRing, Select, Swallow } from "@eam/ui";
import { startTransition, useActionState, useEffect, useState, type SubmitEvent } from "react";
import { useToast } from "@/components/toaster";
import type { TransferClass } from "@/lib/data/transfers";
import type { ActionState } from "@/lib/forms";

const teachersOf = (classes: TransferClass[]) => [...new Set(classes.map((c) => c.teacher))].toSorted((a, b) => a.localeCompare(b));
const days = (c: TransferClass) => c.weekdays.map((d) => weekdayShort[d]).join(", ");

/**
 * A transfer written like a boarding pass: where from, who, where to, and on the stub when the first lesson there is. The academy's
 * swallow makes the flight. Saving it moves the students at once.
 */
export function TransferTicket({ classes, action }: { classes: TransferClass[]; action: (state: ActionState, fd: FormData) => Promise<ActionState> }) {
  const [state, save, pending] = useActionState(action, {});
  const toast = useToast();
  const [fromTeacher, setFromTeacher] = useState("");
  const [fromId, setFromId] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [toTeacher, setToTeacher] = useState("");
  const [toId, setToId] = useState("");

  useEffect(() => {
    if (!state.ok) return;
    toast(state.message ?? "Шилжүүллээ.");
    // Only react to a new result from the action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const from = classes.find((c) => c.id === fromId);
  const to = classes.find((c) => c.id === toId);
  // After a transfer the students who left are no longer in the class, so they drop out of the choice by themselves.
  const moving = from?.students.filter((s) => chosen.includes(s.id)) ?? [];
  const departures = classes.filter((c) => !fromTeacher || c.teacher === fromTeacher);
  const arrivals = classes.filter((c) => c.id !== fromId && (!toTeacher || c.teacher === toTeacher));
  const full = to ? moving.length > to.seats : false;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => save(data));
  }

  return (
    <form onSubmit={submit} className="overflow-hidden rounded-2xl border border-line bg-surface">
      <input type="hidden" name="from" value={fromId} />
      <input type="hidden" name="to" value={toId} />
      {moving.map((s) => (
        <input key={s.id} type="hidden" name="student" value={s.id} />
      ))}

      <Route from={from} to={to} />

      <div className="grid lg:grid-cols-2">
        <section aria-label="Хаанаас" className="flex min-w-0 flex-col gap-4 p-6 max-lg:border-b max-lg:border-line lg:border-r lg:border-line">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Багш" htmlFor="from-teacher">
              <Select
                id="from-teacher"
                value={fromTeacher}
                onChange={(e) => {
                  setFromTeacher(e.target.value);
                  setFromId("");
                  setChosen([]);
                }}
              >
                <option value="">Бүх багш</option>
                {teachersOf(classes).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
            <Field label="Анги" htmlFor="from-class">
              <Select
                id="from-class"
                value={fromId}
                onChange={(e) => {
                  setFromId(e.target.value);
                  setChosen([]);
                  if (e.target.value === toId) setToId("");
                }}
              >
                <option value="" disabled>
                  Сонгох
                </option>
                {departures.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} ({c.students.length} сурагч)
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {from ? (
            <Passengers students={from.students} chosen={moving.map((s) => s.id)} onChange={setChosen} />
          ) : (
            <p className="text-[14px] text-ink-muted">Ангиа сонгоход сурагчдын нэрс энд гарна.</p>
          )}
        </section>

        <section aria-label="Хаашаа" className="flex min-w-0 flex-col gap-4 p-6">
          <Field label="Очих багш" htmlFor="to-teacher">
            <Select
              id="to-teacher"
              value={toTeacher}
              onChange={(e) => {
                setToTeacher(e.target.value);
                setToId("");
              }}
            >
              <option value="">Бүх багш</option>
              {teachersOf(classes).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          {arrivals.length ? (
            <fieldset className="min-w-0">
              <legend className="mb-1.5 text-[13px] font-medium text-ink">Очих анги, өдөр, цаг</legend>
              <div className="flex max-h-80 flex-col gap-2 overflow-y-auto p-0.5">
                {arrivals.map((c) => (
                  <label
                    key={c.id}
                    className={cn(
                      "flex cursor-pointer items-center gap-4 rounded-xl border px-4 py-3 transition-colors",
                      "has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-accent",
                      c.id === toId ? "border-accent bg-accent-soft" : "border-line hover:border-line-strong",
                      !c.seats && "cursor-not-allowed opacity-55",
                    )}
                  >
                    <input type="radio" className="sr-only" name="arrival" checked={c.id === toId} disabled={!c.seats} onChange={() => setToId(c.id)} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[15px] font-semibold text-ink">{c.code}</span>
                      <span className="mt-0.5 block truncate text-[13px] text-ink-muted">{c.teacher}</span>
                    </span>
                    <span className="tabular shrink-0 text-right leading-tight">
                      <span className="block text-[13px] font-medium text-ink">
                        {days(c)} {c.start}
                      </span>
                      <span className="mt-0.5 block text-[12px] text-ink-muted">{c.seats ? `${c.seats} суудал` : "Дүүрсэн"}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="text-[14px] text-ink-muted">Очих анги алга. Эхлээд «Анги нээх»-ээр нээнэ үү.</p>
          )}
        </section>
      </div>

      {/* The stub, torn off along the dotted line. */}
      <div className="relative border-t-2 border-dashed border-line-strong bg-paper px-6 py-5">
        <span aria-hidden className="absolute -top-3 -left-3 size-6 rounded-full border border-line bg-paper" />
        <span aria-hidden className="absolute -top-3 -right-3 size-6 rounded-full border border-line bg-paper" />
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <dl className="flex flex-wrap gap-x-10 gap-y-3">
            <Fact label="Сурагч" value={moving.length ? (moving.length === 1 ? moving[0].name : `${moving.length} сурагч`) : "—"} />
            <Fact label="Багш" value={to?.teacher ?? "—"} />
            <Fact label="Эхний хичээл" value={to?.next ? `${weekdayLabels[isoWeekday(to.next)]}, ${formatDayMonth(to.next)}` : "—"} />
            <Fact label="Цаг" value={to ? `${to.start}–${to.end}` : "—"} />
          </dl>
          <Button type="submit" disabled={pending || !moving.length || !to || full} className="h-12 px-7 text-[15px]">
            {pending ? "Шилжүүлж байна…" : "Шилжүүлэх"}
          </Button>
        </div>
        <p aria-live="polite" className={cn("mt-3 text-[13px] text-negative", !(full || state.error) && "hidden")}>
          {full ? `Очих ангид ${to?.seats} суудал байна.` : pending ? null : state.error}
        </p>
      </div>
    </form>
  );
}

/** The head of the ticket: one class, the swallow on its way, the other class. */
function Route({ from, to }: { from?: TransferClass; to?: TransferClass }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 bg-accent px-6 py-6 text-white sm:gap-8">
      <Stop label="Хаанаас" stop={from} />
      <span aria-hidden className="flex items-center gap-2 text-white/60 sm:gap-3">
        <span className="hidden w-12 border-t-2 border-dashed border-current sm:block lg:w-24" />
        <Swallow className="w-10 fill-white sm:w-14" />
        <span className="hidden w-12 border-t-2 border-dashed border-current sm:block lg:w-24" />
      </span>
      <Stop label="Хаашаа" stop={to} end />
    </div>
  );
}

function Stop({ label, stop, end = false }: { label: string; stop?: TransferClass; end?: boolean }) {
  return (
    <div className={cn("min-w-0", end && "text-right")}>
      <p className="text-[13px] text-white/80">{label}</p>
      <p className="truncate text-[20px] leading-tight font-bold tracking-[-0.02em] sm:text-[28px]">{stop?.code ?? "—"}</p>
      <p className="mt-0.5 truncate text-[13px] text-white/80">{stop ? `${stop.teacher}, ${days(stop)} ${stop.start}` : "Анги сонгоогүй"}</p>
    </div>
  );
}

type PassengersProps = { students: TransferClass["students"]; chosen: string[]; onChange: (ids: string[]) => void };

function Passengers({ students, chosen, onChange }: PassengersProps) {
  if (!students.length) return <p className="text-[14px] text-ink-muted">Энэ ангид сурагч алга.</p>;
  const all = chosen.length === students.length;
  return (
    <fieldset className="min-w-0">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <legend className="float-left text-[13px] font-medium text-ink">Шилжих сурагч</legend>
        <button
          type="button"
          onClick={() => onChange(all ? [] : students.map((s) => s.id))}
          className={cn("cursor-pointer rounded-sm text-[13px] font-medium text-accent hover:text-accent-strong", focusRing)}
        >
          {all ? "Сонголтыг арилгах" : "Бүгдийг сонгох"}
        </button>
      </div>
      <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto p-0.5">
        {students.map((s) => {
          const on = chosen.includes(s.id);
          return (
            <li key={s.id}>
              <label className={cn("flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2", on ? "bg-accent-soft" : "hover:bg-sunken")}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => onChange(on ? chosen.filter((id) => id !== s.id) : [...chosen, s.id])}
                  className="size-4 shrink-0 accent-accent"
                />
                <span className="min-w-0 flex-1 truncate text-[15px] text-ink">{s.name}</span>
                <span className="tabular shrink-0 text-[12px] text-ink-muted">{s.code}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-ink-muted">{label}</dt>
      <dd className="tabular mt-0.5 text-[16px] font-semibold text-ink">{value}</dd>
    </div>
  );
}
