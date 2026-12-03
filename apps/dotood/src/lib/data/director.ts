import "server-only";
import { endOfMonth, formatDate, startOfMonth } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { must } from "./util";

export type PeriodKey = "month" | "last-month" | "quarter" | "year";

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "month", label: "Энэ сар" },
  { key: "last-month", label: "Өмнөх сар" },
  { key: "quarter", label: "Улирал" },
  { key: "year", label: "Жил" },
];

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

/** Every figure of the director's dashboard in one go: the period, its comparison, 12 months and the branches. */
export const getDirectorDashboard = cache(async (period: Period, branchId: string | null) => {
  const supabase = await createClient();
  const [kpis, monthly, branches, branchList] = await Promise.all([
    supabase.rpc("director_kpis", {
      p_from: period.from,
      p_to: period.to,
      p_prev_from: period.prevFrom,
      p_prev_to: period.prevTo,
      p_branch: branchId ?? undefined,
    }),
    supabase.rpc("director_monthly", { p_months: 12, p_branch: branchId ?? undefined }),
    supabase.rpc("director_branches", { p_from: period.from, p_to: period.to }),
    supabase.from("branches").select("id, name").order("name"),
  ]);
  return {
    kpis: new Map(must(kpis).map((k) => [k.metric, { current: k.current_value, previous: k.previous_value }])),
    monthly: must(monthly),
    branches: must(branches),
    branchList: must(branchList),
  };
});
