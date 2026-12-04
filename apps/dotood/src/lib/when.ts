import { formatDayMonth, formatTime, ubDate, ubParts, ubToday, weekdayLabels, weekdayShort } from "@eam/db";

/**
 * "Өнөөдөр 18:00", "Маргааш 18:00", "Баасан 18:00", "12-р сарын 20, 18:00" in Ulaanbaatar. Takes `now` as an argument:
 * pages read the clock after their data, as Cache Components requires, and pass it in.
 */
export function whenLabel(instant: string, now: number) {
  const days = Math.round((Date.parse(ubDate(instant)) - Date.parse(ubToday(new Date(now)))) / 86_400_000);
  const time = formatTime(instant);
  if (days === 0) return `Өнөөдөр ${time}`;
  if (days === 1) return `Маргааш ${time}`;
  if (days === -1) return `Өчигдөр ${time}`;
  if (days > 1 && days < 7) return `${weekdayLabels[ubParts(instant).weekday]} ${time}`;
  return `${formatDayMonth(instant)}, ${time}`;
}

/** When a class meets: "Да, Лх 18:00", and "Да–Ба 18:00" for days in a row. */
export function meets(c: { weekdays: number[]; start_time: string }) {
  const days = c.weekdays.toSorted((a, b) => a - b);
  const inARow = days.length > 2 && days.every((d, i) => d === days[0]! + i);
  const names = (inARow ? [days[0]!, days.at(-1)!] : days).map((d) => weekdayShort[d]);
  return `${names.join(inARow ? "–" : ", ")} ${formatTime(c.start_time)}`;
}
