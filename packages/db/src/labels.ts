import type { Enums } from "./database.types";

export type Tone = "neutral" | "blue" | "green" | "amber" | "red" | "violet" | "cyan";

type LabelMap<T extends string> = Record<T, string>;
type ToneMap<T extends string> = Record<T, Tone>;

export const roleLabels: LabelMap<Enums<"app_role">> = {
  director: "Захирал",
  admin: "Админ",
  manager: "Сургалтын менежер",
  accountant: "Нягтлан",
  teacher: "Багш",
  info: "Мэдээллийн ажилтан",
  engineer: "Инженер",
  student: "Сурагч",
  parent: "Эцэг эх",
};

export const programLabels: LabelMap<Enums<"program_type">> = {
  general: "Ерөнхий англи хэл",
  ielts: "IELTS",
  toefl: "TOEFL iBT",
  sat: "SAT",
  gre_gmat: "GRE / GMAT",
  kids: "Хүүхдийн англи хэл",
  speaking: "Speaking Club",
};

export const levelLabels: LabelMap<Enums<"cefr_level">> = {
  pre_a1: "Pre-A1",
  a1: "A1 Анхан",
  a2: "A2 Суурь",
  b1: "B1 Дунд",
  b2: "B2 Ахисан дунд",
  c1: "C1 Гүнзгий",
  c2: "C2 Чөлөөтэй",
};

export const studentStatusLabels: LabelMap<Enums<"student_status">> = {
  active: "Суралцаж байгаа",
  paused: "Түр завсарласан",
  graduated: "Төгссөн",
  dropped: "Гарсан",
};
export const studentStatusTones: ToneMap<Enums<"student_status">> = {
  active: "green",
  paused: "amber",
  graduated: "blue",
  dropped: "neutral",
};

export const groupStatusLabels: LabelMap<Enums<"group_status">> = {
  planned: "Элсэлт явагдаж байна",
  active: "Хичээллэж байна",
  completed: "Дууссан",
  cancelled: "Цуцлагдсан",
};
export const groupStatusTones: ToneMap<Enums<"group_status">> = {
  planned: "violet",
  active: "green",
  completed: "neutral",
  cancelled: "red",
};

export const enrollmentStatusLabels: LabelMap<Enums<"enrollment_status">> = {
  active: "Идэвхтэй",
  completed: "Төгссөн",
  dropped: "Гарсан",
  transferred: "Шилжсэн",
};
export const enrollmentStatusTones: ToneMap<Enums<"enrollment_status">> = {
  active: "green",
  completed: "blue",
  dropped: "neutral",
  transferred: "amber",
};

export const sessionStatusLabels: LabelMap<Enums<"session_status">> = {
  scheduled: "Товлогдсон",
  completed: "Орсон",
  cancelled: "Цуцлагдсан",
};
export const sessionStatusTones: ToneMap<Enums<"session_status">> = {
  scheduled: "blue",
  completed: "green",
  cancelled: "red",
};

export const attendanceLabels: LabelMap<Enums<"attendance_status">> = {
  present: "Ирсэн",
  late: "Хоцорсон",
  absent: "Тасалсан",
  excused: "Чөлөөтэй",
};
export const attendanceTones: ToneMap<Enums<"attendance_status">> = {
  present: "green",
  late: "amber",
  absent: "red",
  excused: "neutral",
};

export const paymentMethodLabels: LabelMap<Enums<"payment_method">> = {
  qpay: "QPay",
  transfer: "Дансаар",
  card: "Карт",
  cash: "Бэлэн",
};

export const leadStageLabels: LabelMap<Enums<"lead_stage">> = {
  new: "Шинэ",
  contacted: "Холбогдсон",
  placement_test: "Түвшин тогтоох",
  trial: "Туршилтын хичээл",
  enrolled: "Элссэн",
  lost: "Татгалзсан",
};
export const leadStageTones: ToneMap<Enums<"lead_stage">> = {
  new: "blue",
  contacted: "cyan",
  placement_test: "violet",
  trial: "amber",
  enrolled: "green",
  lost: "neutral",
};

export const leadSourceLabels: LabelMap<Enums<"lead_source">> = {
  facebook: "Facebook",
  instagram: "Instagram",
  referral: "Танилаар",
  walk_in: "Өөрөө ирсэн",
  website: "Вэбсайт",
  event: "Арга хэмжээ",
  other: "Бусад",
};

export const expenseCategoryLabels: LabelMap<Enums<"expense_category">> = {
  rent: "Түрээс",
  salary: "Цалин",
  marketing: "Маркетинг",
  materials: "Сургалтын материал",
  utilities: "Ашиглалтын зардал",
  other: "Бусад",
};

export const examLabels: LabelMap<Enums<"exam_type">> = {
  placement: "Түвшин тогтоох",
  ielts_mock: "IELTS mock",
  toefl_mock: "TOEFL mock",
  sat_mock: "SAT practice",
  level_test: "Түвшний шалгалт",
};

export const employmentLabels: LabelMap<Enums<"employment_type">> = {
  full_time: "Үндсэн",
  part_time: "Цагийн",
};

export const workLogLabels: LabelMap<Enums<"work_log_kind">> = {
  prep: "Хичээл бэлтгэл",
  meeting: "Хурал",
  substitute: "Орлон заалт",
  event: "Арга хэмжээ",
  other: "Бусад",
};

export const homeworkSkillLabels: LabelMap<Enums<"homework_skill">> = {
  listening: "Сонсгол",
  reading: "Унших",
  writing: "Бичих",
  speaking: "Ярих",
  vocabulary: "Үгийн сан",
  grammar: "Дүрэм",
  other: "Бусад",
};

export const submissionStatusLabels: LabelMap<Enums<"submission_status">> = {
  submitted: "Илгээсэн",
  reviewed: "Дүгнэсэн",
};

export const requestKindLabels: LabelMap<Enums<"request_kind">> = {
  leave: "Чөлөөний хүсэлт",
  makeup: "Нөхөх хичээл",
  transfer: "Анги, цаг солих",
  pause: "Сургалт түр зогсоох",
  certificate: "Тодорхойлолт авах",
  password_reset: "Нууц үг сэргээх",
  other: "Бусад хүсэлт",
};

export const requestStatusLabels: LabelMap<Enums<"request_status">> = {
  pending: "Хүлээгдэж буй",
  approved: "Зөвшөөрсөн",
  rejected: "Татгалзсан",
  cancelled: "Цуцалсан",
};

export const requestStatusTones: ToneMap<Enums<"request_status">> = {
  pending: "amber",
  approved: "green",
  rejected: "red",
  cancelled: "neutral",
};

/** ISO weekday (1 = Monday) to Mongolian names. */
export const weekdayLabels: Record<number, string> = {
  1: "Даваа",
  2: "Мягмар",
  3: "Лхагва",
  4: "Пүрэв",
  5: "Баасан",
  6: "Бямба",
  7: "Ням",
};
export const weekdayShort: Record<number, string> = { 1: "Да", 2: "Мя", 3: "Лх", 4: "Пү", 5: "Ба", 6: "Бя", 7: "Ня" };

/** Turns an enum label map into `{ value, label }` options in declaration order. */
export function options<T extends string>(labels: LabelMap<T>) {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}
