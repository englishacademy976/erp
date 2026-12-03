import { formatDayMonth, formatTime, ubDate, ubParts, ubToday, weekdayLabels } from "@eam/db";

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
