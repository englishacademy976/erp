import { formatDayMonth, formatNumber, formatTime, ubDate, weekdayLabels, ubParts, type Enums } from "@eam/db";

// Pure helpers for the learning screens. They take `now` as an argument: pages read the clock after their data, as
// Cache Components requires, and pass it in.

const DAY_MS = 86_400_000;

/** Whole days from one Ulaanbaatar date to another (YYYY-MM-DD or instants). */
export function daysBetween(from: string | Date, to: string | Date) {
  const a = typeof from === "string" && from.length === 10 ? from : ubDate(from);
  const b = typeof to === "string" && to.length === 10 ? to : ubDate(to);
  return Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / DAY_MS);
}

export type HomeworkState = "todo" | "overdue" | "submitted" | "reviewed";

export function homeworkState(h: { status: Enums<"submission_status"> | null; due_at: string }, now: number): HomeworkState {
  if (h.status === "reviewed") return "reviewed";
  if (h.status === "submitted") return "submitted";
  return new Date(h.due_at).getTime() < now ? "overdue" : "todo";
}

/** "Өнөөдөр 23:00", "Маргааш 23:00", "Баасан 23:00", "12-р сарын 20, 23:00", or how long ago it was due. */
export function dueLabel(dueAt: string, now: number) {
  const days = daysBetween(new Date(now), dueAt);
  const time = formatTime(dueAt);
  if (new Date(dueAt).getTime() < now) {
    if (days === 0) return `Өнөөдөр ${time}-д дууссан`;
    return `${-days} хоногийн өмнө дууссан`;
  }
  if (days === 0) return `Өнөөдөр ${time}`;
  if (days === 1) return `Маргааш ${time}`;
  if (days < 7) return `${weekdayLabels[ubParts(dueAt).weekday]} ${time}`;
  return `${formatDayMonth(dueAt)}, ${time}`;
}

/** Where the student is in a course: the month (1-based) of how many, and the share of the course behind them. */
export function courseProgress(course: { start_date: string; end_date: string }, now: number) {
  const total = Math.max(1, daysBetween(course.start_date, course.end_date) + 1);
  const elapsed = Math.min(total, Math.max(0, daysBetween(course.start_date, new Date(now)) + 1));
  const months = Math.max(1, Math.round(total / 30.4));
  const month = Math.min(months, Math.max(1, Math.ceil((elapsed / total) * months)));
  return { total, elapsed, months, month, share: elapsed / total, started: elapsed > 0, daysLeft: total - elapsed };
}

/** The course the plan is about: the current IELTS class if there is one, otherwise the most recent current class. */
export function mainCourse<T extends { program: Enums<"program_type">; enrollment_status: Enums<"enrollment_status"> }>(courses: T[]) {
  const current = courses.filter((c) => c.enrollment_status === "active");
  return current.find((c) => c.program === "ielts") ?? current[0] ?? null;
}

/** A stage's name as students say it: the office writes "Grammar". */
export const stageLabel = (name: string) => (name.toLowerCase() === "grammar" ? "Дүрэм" : name);

/** The colours of the charts. */
export type Tone = "red" | "yellow" | "blue" | "green";

/** Each subject keeps its colour wherever it is drawn; the words are green. */
export function stageTone(name: string): Tone {
  const subject = name.toLowerCase();
  return subject.includes("grammar") ? "red" : subject.includes("reading") ? "yellow" : subject.includes("ielts") ? "blue" : "green";
}

/** A share as a percentage: never 100% before it is, and never 0% once it has begun. */
export const percent = (share: number) => (share > 0 && share < 0.01 ? "<1%" : `${share < 1 ? Math.min(99, Math.round(share * 100)) : 100}%`);

/** IELTS bands as IELTS writes them: "6.5", and whole bands with one decimal ("7.0"). */
export function formatBand(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  return Number.isInteger(n) ? n.toFixed(1) : String(n);
}

/** A result's overall score: IELTS bands as bands ("6.5"), other tests as plain numbers ("72"). */
export function formatScore(exam: Enums<"exam_type">, value: number | string | null | undefined) {
  if (exam === "ielts_mock") return formatBand(value);
  const n = Number(value ?? 0);
  return formatNumber(n, Number.isInteger(n) ? 0 : 1);
}
