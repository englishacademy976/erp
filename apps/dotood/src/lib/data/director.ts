import "server-only";
import { addDays, endOfMonth, formatDate, leadSourceLabels, startOfMonth, ubInstant, ubToday, type Enums } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { judgeClass, VERDICTS } from "@/lib/class-health";
import { must, param, type SearchParams } from "./util";

export type PeriodKey = "days" | "month" | "last-month" | "quarter" | "year";

/** The first one is what a page opens with: unlike the month so far, it says something on the first of the month too. */
export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "days", label: "Сүүлийн 30 хоног" },
  { key: "month", label: "Энэ сар" },
  { key: "last-month", label: "Өмнөх сар" },
  { key: "quarter", label: "Улирал" },
  { key: "year", label: "Жил" },
];

/** The period a page's address asks for (`?period=`). */
export const periodParam = (params: SearchParams): PeriodKey => PERIODS.find((p) => p.key === param(params, "period"))?.key ?? PERIODS[0]!.key;

/** Same day `months` months away, clamped to that month's last day (31 March minus one month is 28/29 February). */
function shiftMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const first = new Date(Date.UTC(y, m - 1 + months, 1)).toISOString().slice(0, 10);
  const last = Number(endOfMonth(first).slice(8, 10));
  return `${first.slice(0, 8)}${String(Math.min(d, last)).padStart(2, "0")}`;
}

export type Period = { key: PeriodKey; from: string; to: string; prevFrom: string; prevTo: string; label: string; compareLabel: string };

/** The selected period and what it is compared with: "so far" periods compare with the same days of the previous one. */
export function periodFor(key: PeriodKey, today: string): Period {
  const range = (from: string, to: string) => `${formatDate(from)} – ${formatDate(to)}`;
  switch (key) {
    case "last-month": {
      const from = startOfMonth(shiftMonths(today, -1));
      const to = endOfMonth(from);
      const prevFrom = startOfMonth(shiftMonths(from, -1));
      return { key, from, to, prevFrom, prevTo: endOfMonth(prevFrom), label: range(from, to), compareLabel: "өмнөх сартай" };
    }
    case "quarter": {
      const month = Number(today.slice(5, 7));
      const from = `${today.slice(0, 4)}-${String(month - ((month - 1) % 3)).padStart(2, "0")}-01`;
      return {
        key,
        from,
        to: today,
        prevFrom: shiftMonths(from, -3),
        prevTo: shiftMonths(today, -3),
        label: range(from, today),
        compareLabel: "өмнөх улирлын мөн үетэй",
      };
    }
    case "year": {
      const from = `${today.slice(0, 4)}-01-01`;
      return {
        key,
        from,
        to: today,
        prevFrom: shiftMonths(from, -12),
        prevTo: shiftMonths(today, -12),
        label: range(from, today),
        compareLabel: "өнгөрсөн жилийн мөн үетэй",
      };
    }
    case "days": {
      const from = addDays(today, -29);
      return {
        key,
        from,
        to: today,
        prevFrom: addDays(from, -30),
        prevTo: addDays(from, -1),
        label: range(from, today),
        compareLabel: "өмнөх 30 хоногтой",
      };
    }
    default: {
      const from = startOfMonth(today);
      return {
        key: "month",
        from,
        to: today,
        prevFrom: shiftMonths(from, -1),
        prevTo: shiftMonths(today, -1),
        label: range(from, today),
        compareLabel: "өмнөх сарын мөн үетэй",
      };
    }
  }
}

/** Every figure of the director's dashboard in one go: the period, its comparison, and 12 months. */
export const getDirectorDashboard = cache(async (period: Period) => {
  const supabase = await createClient();
  const [kpis, monthly] = await Promise.all([
    supabase.rpc("director_kpis", {
      p_from: period.from,
      p_to: period.to,
      p_prev_from: period.prevFrom,
      p_prev_to: period.prevTo,
    }),
    supabase.rpc("director_monthly", { p_months: 12 }),
  ]);
  return {
    kpis: new Map(must(kpis).map((k) => [k.metric, { current: k.current_value, previous: k.previous_value }])),
    monthly: must(monthly),
  };
});

/** Every running class with how it is doing, those that need attention first. */
export const getClassWatch = cache(async () => {
  const supabase = await createClient();
  return must(await supabase.rpc("director_classes"))
    .map((c) => ({ ...c, ...judgeClass(c) }))
    .toSorted((a, b) => VERDICTS.indexOf(a.verdict) - VERDICTS.indexOf(b.verdict) || a.code.localeCompare(b.code));
});
export type WatchedClass = Awaited<ReturnType<typeof getClassWatch>>[number];

/** Every teacher's hours in a period beside the one before it, and what they left undone. Most hours first. */
export const getTeacherWatch = cache(async (from: string, to: string, prevFrom: string, prevTo: string) => {
  const supabase = await createClient();
  const [hours, before, duties] = await Promise.all([
    supabase.rpc("teacher_hours", { p_from: from, p_to: to }),
    supabase.rpc("teacher_hours", { p_from: prevFrom, p_to: prevTo }),
    supabase.rpc("director_teachers", { p_from: from, p_to: to }),
  ]);
  const earlier = new Map(must(before).map((t) => [t.teacher_id, Number(t.teaching_hours) + Number(t.extra_hours)]));
  const duty = new Map(must(duties).map((t) => [t.teacher_id, t]));
  return must(hours)
    .map((t) => {
      const teaching = Number(t.teaching_hours);
      const extra = Number(t.extra_hours);
      const { cancelled = 0, unmarked = 0, to_review = 0 } = duty.get(t.teacher_id) ?? {};
      const total = teaching + extra;
      return {
        id: t.teacher_id,
        name: t.full_name,
        color: t.color,
        lessons: t.sessions,
        pay: Number(t.total_pay),
        before: earlier.get(t.teacher_id) ?? 0,
        teaching,
        extra,
        total,
        cancelled,
        unmarked,
        to_review,
      };
    })
    .toSorted((a, b) => b.total - a.total);
});

/** How many students still owe tuition. */
export const countDebtors = cache(async () => {
  const supabase = await createClient();
  const { count, error } = await supabase.from("student_balances").select("student_id", { count: "exact", head: true }).gt("balance", 0);
  if (error) throw new Error(error.message);
  return count ?? 0;
});

/** Everyone who asked about studying, by how far they have come. */
export const getLeadStages = cache(async () => {
  const supabase = await createClient();
  return must(await supabase.rpc("lead_funnel"));
});

/** Where the people who asked about studying heard of the academy, over the last year, and how many of them joined. */
export const getLeadSources = cache(async () => {
  const supabase = await createClient();
  const leads = must(
    await supabase
      .from("leads")
      .select("source, stage")
      .gte("created_at", ubInstant(addDays(ubToday(), -365)).toISOString())
      .limit(5000),
  );
  const sources = new Map<Enums<"lead_source">, { asked: number; joined: number }>();
  for (const lead of leads) {
    const s = sources.get(lead.source) ?? { asked: 0, joined: 0 };
    sources.set(lead.source, { asked: s.asked + 1, joined: s.joined + (lead.stage === "enrolled" ? 1 : 0) });
  }
  return [...sources].map(([source, s]) => ({ label: leadSourceLabels[source], ...s })).toSorted((a, b) => b.asked - a.asked);
});
