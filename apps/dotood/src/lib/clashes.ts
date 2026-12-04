// Which teachers are already taken. Pure, so the office's forms can grey out a busy teacher while the server checks the same rule.

/** A stage of a class as the hours it takes from its teacher. */
export type Slot = {
  id: string;
  code: string;
  teacher_id: string | null;
  weekdays: number[];
  /** "18:00" or "18:00:00"; compared as text. */
  start_time: string;
  end_time: string;
  start_date: string;
  end_date: string;
};

/** Whether two slots ever meet at the same time: a shared weekday, overlapping hours, overlapping dates. */
export function overlaps(a: Slot, b: Slot) {
  return (
    a.id !== b.id &&
    a.start_date <= b.end_date &&
    b.start_date <= a.end_date &&
    a.start_time.slice(0, 5) < b.end_time.slice(0, 5) &&
    b.start_time.slice(0, 5) < a.end_time.slice(0, 5) &&
    a.weekdays.some((day) => b.weekdays.includes(day))
  );
}

/** The teachers already in class while `slot` meets. */
export const busyTeachers = (slot: Slot, others: Slot[]) => [
  ...new Set(others.flatMap((other) => (other.teacher_id && overlaps(slot, other) ? [other.teacher_id] : []))),
];

/** The sentence for the double booking `slot` would cause, or null. */
export function clashMessage(slot: Slot, others: Slot[]) {
  const other = slot.teacher_id ? others.find((o) => o.teacher_id === slot.teacher_id && overlaps(slot, o)) : undefined;
  return other ? `${slot.code}: багш энэ цагт ${other.code} ангид хичээлтэй байна.` : null;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Hours a week the class meets. */
export const weeklyHours = (s: Pick<Slot, "weekdays" | "start_time" | "end_time">) => ((minutes(s.end_time) - minutes(s.start_time)) / 60) * s.weekdays.length;

/** "18:00" and 90 minutes: "19:30". */
export function timeAfter(start: string, length: number) {
  const end = minutes(start) + length;
  return `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
}
