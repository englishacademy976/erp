// Formatting for Mongolian UI. All calendar logic runs in Asia/Ulaanbaatar (UTC+8, no DST),
// whatever the server's own time zone is (Vercel runs in UTC).

export const TIME_ZONE = "Asia/Ulaanbaatar";
const UB_OFFSET_MINUTES = 8 * 60;

const groupDigits = (n: number) =>
  Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");

/** 1250000 → "1 250 000₮" */
export function formatMNT(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  return `${n < 0 ? "−" : ""}${groupDigits(Math.abs(n))}₮`;
}

/** 1250000 → "1.3 сая₮", for chart axes and compact tiles. */
export function formatMNTCompact(value: number | string | null | undefined) {
  const n = Number(value ?? 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? "−" : "";
  if (abs >= 1_000_000_000) return `${sign}${trim(abs / 1_000_000_000)} тэрбум₮`;
  if (abs >= 1_000_000) return `${sign}${trim(abs / 1_000_000)} сая₮`;
  if (abs >= 1_000) return `${sign}${trim(abs / 1_000)} мянга₮`;
  return `${sign}${abs}₮`;
}

const trim = (n: number) => (n >= 100 ? Math.round(n).toString() : n.toFixed(1).replace(/\.0$/, ""));

export function formatNumber(value: number | string | null | undefined, digits = 0) {
  const n = Number(value ?? 0);
  const [int, frac] = Math.abs(n).toFixed(digits).split(".");
  return `${n < 0 ? "−" : ""}${groupDigits(Number(int))}${frac ? `.${frac}` : ""}`;
}

export function formatPercent(value: number | string | null | undefined, digits = 1) {
  if (value === null || value === undefined || value === "") return "—";
  return `${Number(value).toFixed(digits).replace(/\.0$/, "")}%`;
}

/** Wall-clock parts of an instant in Ulaanbaatar. */
export function ubParts(input: Date | string | number) {
  const d = new Date(new Date(input).getTime() + UB_OFFSET_MINUTES * 60_000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay() === 0 ? 7 : d.getUTCDay(),
  };
}

const pad = (n: number) => n.toString().padStart(2, "0");

/** Today's date in Ulaanbaatar as YYYY-MM-DD. */
export function ubToday(now: Date = new Date()) {
  const p = ubParts(now);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** YYYY-MM-DD of an instant in Ulaanbaatar. */
export function ubDate(input: Date | string) {
  const p = ubParts(input);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** The UTC instant of a wall-clock date and time in Ulaanbaatar. */
export function ubInstant(date: string, time = "00:00") {
  return new Date(`${date}T${time.length === 5 ? `${time}:00` : time}+08:00`);
}

/** Adds days to a YYYY-MM-DD date string. */
export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The same day some months later (the last day of a shorter month); half a month counts as fifteen days. */
export function addMonths(date: string, months: number) {
  const whole = Math.floor(months);
  const d = new Date(`${startOfMonth(date)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + whole);
  const last = endOfMonth(d.toISOString().slice(0, 10));
  const same = `${last.slice(0, 8)}${date.slice(8)}`;
  return addDays(same < last ? same : last, Math.round((months - whole) * 30));
}

/** ISO weekday (1 = Monday) of a YYYY-MM-DD date. */
export function isoWeekday(date: string) {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

/** Monday of the week containing a YYYY-MM-DD date. */
export function startOfWeek(date: string) {
  return addDays(date, 1 - isoWeekday(date));
}

export function startOfMonth(date: string) {
  return `${date.slice(0, 7)}-01`;
}

export function endOfMonth(date: string) {
  const d = new Date(`${startOfMonth(date)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  d.setUTCDate(0);
  return d.toISOString().slice(0, 10);
}

/** "2026.12.02" for a date string or instant (instants are read in Ulaanbaatar). */
export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value.replaceAll("-", ".");
  const p = ubParts(value);
  return `${p.year}.${pad(p.month)}.${pad(p.day)}`;
}

/** "12-р сарын 2" */
export function formatDayMonth(value: string | Date) {
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ubDate(value);
  return `${Number(date.slice(5, 7))}-р сарын ${Number(date.slice(8, 10))}`;
}

/** "14:00" in Ulaanbaatar for an instant, or trims "14:00:00" time strings. */
export function formatTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  if (typeof value === "string" && /^\d{2}:\d{2}/.test(value)) return value.slice(0, 5);
  const p = ubParts(value);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return `${formatDate(value)} ${formatTime(value)}`;
}

/** "2026-11-01" → "11-р сар", or with the year when asked. */
export function formatMonth(value: string, withYear = false) {
  const month = Number(value.slice(5, 7));
  return withYear ? `${value.slice(0, 4)} оны ${month}-р сар` : `${month}-р сар`;
}

/** Minutes since midnight for "HH:MM[:SS]". */
export function minutesOf(time: string) {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function hoursBetween(start: string | Date, end: string | Date) {
  return (new Date(end).getTime() - new Date(start).getTime()) / 3_600_000;
}

/** Mongolian short name: last name initial + first name, e.g. "Б. Анужин". */
export function shortName(person: { first_name: string | null; last_name: string | null }) {
  const initial = person.last_name?.trim().charAt(0);
  return `${initial ? `${initial}. ` : ""}${person.first_name ?? ""}`.trim();
}

export function fullName(person: { first_name: string | null; last_name: string | null }) {
  return `${person.last_name ?? ""} ${person.first_name ?? ""}`.trim();
}
