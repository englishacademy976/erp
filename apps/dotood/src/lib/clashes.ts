// Who and what is already taken. Pure, so the office's forms can grey out a busy teacher while the server checks the same rule.

export type Slot = {
  id: string;
  code: string;
  teacher_id: string | null;
  room_id: string | null;
  weekdays: number[];
  /** "18:00" or "18:00:00"; compared as text. */
  start_time: string;
  end_time: string;
  start_date: string;
  end_date: string;
};

/** Whether two classes ever meet at the same time: a shared weekday, overlapping hours, overlapping dates. */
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

/** The teachers and rooms taken while `slot` meets. */
export function busyDuring(slot: Slot, others: Slot[]) {
  const taken = others.filter((other) => overlaps(slot, other));
  const ids = (pick: (s: Slot) => string | null) => [...new Set(taken.map(pick).filter((id): id is string => Boolean(id)))];
  return { teachers: ids((s) => s.teacher_id), rooms: ids((s) => s.room_id) };
}

/** The sentence for the first double booking `slot` would cause, or null. */
export function clashMessage(slot: Slot, others: Slot[]) {
  for (const other of others) {
    if (!overlaps(slot, other)) continue;
    if (slot.teacher_id && slot.teacher_id === other.teacher_id) return `${slot.code}: багш энэ цагт ${other.code} ангид хичээлтэй байна.`;
    if (slot.room_id && slot.room_id === other.room_id) return `${slot.code}: танхим энэ цагт ${other.code} ангид эзлэгдсэн байна.`;
  }
  return null;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Hours a week the class meets. */
export const weeklyHours = (s: Pick<Slot, "weekdays" | "start_time" | "end_time">) => ((minutes(s.end_time) - minutes(s.start_time)) / 60) * s.weekdays.length;
