import { formatDayMonth, formatMNT, formatMNTCompact, formatMonth, formatNumber, formatPercent } from "@eam/db";

export type ValueFormat = "mnt" | "number" | "percent" | "hours" | "score";
export type XFormat = "month" | "week" | "day" | "none";

/** Categorical order: the brand green first (single series), then orange; green + orange pass the CVD and contrast checks. */
export const SERIES_COLORS = ["#10a37f", "#eb6834", "#2a78d6", "#eda100", "#e87ba4", "#6250d6", "#e34948", "#008300"] as const;
/** The engineer's charts: green for use, red only for errors. */
export const CONSOLE_COLORS = { use: "#43a047", errors: "#e53935" } as const;
/** The teacher's charts. Neighbours pass the CVD check in this order; yellow always has its value printed beside it. */
export const TEACHER_COLORS = ["#0a84e0", "#eda100", "#12a08a", "#6f3fd6", "#e0396a"] as const;
export const GRID = "#e6e9ef";
export const AXIS = "#586379";

export function formatValue(value: unknown, format: ValueFormat) {
  if (value === null || value === undefined || value === "") return "—";
  switch (format) {
    case "mnt":
      return formatMNT(Number(value));
    case "percent":
      return formatPercent(Number(value));
    case "hours":
      return `${formatNumber(Number(value), 1).replace(/\.0$/, "")} цаг`;
    case "score":
      return formatNumber(Number(value), 1);
    default:
      return formatNumber(Number(value));
  }
}

/** Short axis ticks: money in millions, everything else as-is. */
export function formatTick(value: unknown, format: ValueFormat) {
  const n = Number(value);
  if (format === "mnt") return formatMNTCompact(n).replace("₮", "");
  if (format === "percent") return `${n}%`;
  return formatNumber(n, format === "score" ? 1 : 0).replace(/\.0$/, "");
}

export function formatX(value: unknown, format: XFormat) {
  const s = String(value ?? "").slice(0, 10);
  if (format === "month") return formatMonth(s);
  if (format === "week" || format === "day") return `${Number(s.slice(5, 7))}/${Number(s.slice(8, 10))}`;
  return s;
}

export function formatXLong(value: unknown, format: XFormat) {
  const s = String(value ?? "").slice(0, 10);
  if (format === "month") return formatMonth(s, true);
  if (format === "week") return `${s.replaceAll("-", ".")}-ны 7 хоног`;
  if (format === "day") return formatDayMonth(s);
  return s;
}
