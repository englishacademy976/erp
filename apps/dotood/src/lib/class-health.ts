import { formatPercent } from "@eam/db";

/**
 * How a class is doing, in one word and the reasons for it: the last four weeks beside the four before them (director_classes). The limits are
 * wide enough that one or two absent students in a class of ten do not count as a trend.
 */
export type Verdict = "down" | "watch" | "steady" | "up" | "new";

/** The order classes are listed in: what needs the director first. */
export const VERDICTS: Verdict[] = ["down", "watch", "up", "steady", "new"];

type Figures = {
  attendance_now: number | null;
  attendance_before: number | null;
  homework_now: number | null;
  homework_before: number | null;
  marks_now: number | null;
  marks_before: number | null;
  away: number;
  gone: number;
  /** Attendance in each of the last eight weeks, oldest first. */
  weeks: (number | null)[];
};

/** [a drop that worries, a drop to keep an eye on, a rise worth naming], in points out of a hundred. */
const LIMITS = { attendance: [6, 4, 5], homework: [15, 9, 12], marks: [10, 6, 8] } as const;
const LOW_ATTENDANCE = 75;

export function judgeClass(c: Figures): { verdict: Verdict; reasons: string[] } {
  // A class needs two earlier weeks before its figures can be compared.
  const comparable = c.weeks.slice(0, 4).filter((w) => w !== null).length >= 2;
  const worse: string[] = [];
  const weaker: string[] = [];
  const better: string[] = [];

  const compare = (label: string, now: number | null, before: number | null, [bad, slight, good]: readonly [number, number, number]) => {
    if (!comparable || now === null || before === null) return;
    const text = `${label} ${formatPercent(before, 0)} → ${formatPercent(now, 0)}`;
    const drop = before - now;
    if (drop >= bad) worse.push(text);
    else if (drop >= slight) weaker.push(text);
    else if (-drop >= good) better.push(text);
  };
  compare("Ирц", c.attendance_now, c.attendance_before, LIMITS.attendance);
  compare("Даалгавар хийсэн", c.homework_now, c.homework_before, LIMITS.homework);
  compare("Даалгаврын дүн", c.marks_now, c.marks_before, LIMITS.marks);
  if (c.gone >= 2) worse.push(`${c.gone} сурагч ангиа орхисон`);
  if (c.away) weaker.push(`${c.away} сурагч 2 долоо хоног ирээгүй`);
  if (!worse.length && !weaker.length && c.attendance_now !== null && c.attendance_now < LOW_ATTENDANCE)
    weaker.push(`Ирц ${formatPercent(c.attendance_now, 0)}, бага байна`);

  if (worse.length) return { verdict: "down", reasons: [...worse, ...weaker] };
  if (weaker.length) return { verdict: "watch", reasons: weaker };
  if (!comparable) return { verdict: "new", reasons: [] };
  return better.length ? { verdict: "up", reasons: better } : { verdict: "steady", reasons: [] };
}
