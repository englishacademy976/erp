import { Constants } from "@eam/db";
import { z } from "zod";

const E = Constants.public.Enums;

/** Optional text: undefined stays undefined (formObject already turned "" into undefined). */
const text = (max = 500) => z.string().max(max, `${max} тэмдэгтээс хэтрэхгүй.`).optional();
const required = (message: string, max = 200) => z.string({ error: message }).min(1, message).max(max);
const phone = z
  .string()
  .regex(/^[0-9+\-\s()]{6,20}$/, "Утасны дугаар буруу байна.")
  .optional();
const money = (message: string) => z.coerce.number({ error: message }).int(message).min(0, message);

export const studentSchema = z.object({
  last_name: required("Овог оруулна уу."),
  first_name: required("Нэр оруулна уу."),
  phone,
  email: z.email("Имэйл хаяг буруу байна.").optional(),
  guardian_name: text(200),
  guardian_phone: phone,
  birth_date: z.iso.date("Төрсөн огноо буруу байна.").optional(),
  level: z.enum(E.cefr_level).optional(),
  target_score: z.coerce.number("Зорилтот оноо тоо байх ёстой.").min(0).max(1600).optional(),
  status: z.enum(E.student_status).default("active"),
  source: z.enum(E.lead_source).optional(),
  branch_id: z.uuid().optional(),
  notes: text(2000),
});

export const enrollmentSchema = z.object({
  group_id: z.uuid({ error: "Анги сонгоно уу." }),
  tuition: money("Төлбөрийн дүн буруу байна.").optional(),
  discount: money("Хөнгөлөлтийн дүн буруу байна.").default(0),
  enrolled_on: z.iso.date().optional(),
});

export const examSchema = z.object({
  exam: z.enum(E.exam_type, { error: "Шалгалтын төрөл сонгоно уу." }),
  taken_on: z.iso.date("Огноо буруу байна."),
  overall: z.coerce.number({ error: "Нийт оноо оруулна уу." }).min(0).max(1600),
  listening: z.coerce.number().min(0).max(120).optional(),
  reading: z.coerce.number().min(0).max(120).optional(),
  writing: z.coerce.number().min(0).max(120).optional(),
  speaking: z.coerce.number().min(0).max(120).optional(),
  note: text(500),
});

export const paymentSchema = z.object({
  enrollment_id: z.uuid({ error: "Анги (элсэлт) сонгоно уу." }),
  amount: z.coerce.number({ error: "Дүн оруулна уу." }).int("Дүн бүхэл тоо байна.").positive("Дүн 0-ээс их байна."),
  method: z.enum(E.payment_method, { error: "Төлбөрийн хэлбэр сонгоно уу." }),
  paid_on: z.iso.date("Огноо буруу байна."),
  note: text(500),
});

export const expenseSchema = z.object({
  category: z.enum(E.expense_category, { error: "Ангилал сонгоно уу." }),
  amount: z.coerce.number({ error: "Дүн оруулна уу." }).int().positive("Дүн 0-ээс их байна."),
  spent_on: z.iso.date("Огноо буруу байна."),
  branch_id: z.uuid().optional(),
  description: text(500),
});

export const groupSchema = z
  .object({
    course_id: z.uuid({ error: "Хөтөлбөр сонгоно уу." }),
    code: z.string().trim().min(1, "Анги бүрд нэр өгнө үү.").max(40, "Ангийн нэр 40 тэмдэгтээс хэтрэхгүй."),
    teacher_id: z.uuid().nullable(),
    room_id: z.uuid().nullable(),
    branch_id: z.uuid().nullable(),
    start_date: z.iso.date("Эхлэх огноо оруулна уу."),
    end_date: z.iso.date("Дуусах огноо оруулна уу."),
    weekdays: z.array(z.coerce.number().int().min(1).max(7)).min(1, "Хичээллэх гарагаа сонгоно уу."),
    start_time: z.string().regex(/^\d{2}:\d{2}$/, "Эхлэх цаг оруулна уу."),
    end_time: z.string().regex(/^\d{2}:\d{2}$/, "Дуусах цаг оруулна уу."),
    capacity: z.coerce.number("Суудлын тоо оруулна уу.").int().min(1).max(60),
  })
  .refine((g) => g.end_date >= g.start_date, { message: "Дуусах огноо эхлэх огнооноос өмнө байна.", path: ["end_date"] })
  .refine((g) => g.end_time > g.start_time, { message: "Дуусах цаг эхлэх цагаас хойш байх ёстой.", path: ["end_time"] });

export const courseSchema = z.object({
  code: required("Код оруулна уу.", 20),
  name: required("Нэр оруулна уу."),
  program: z.enum(E.program_type, { error: "Хөтөлбөрийн төрөл сонгоно уу." }),
  level: z.enum(E.cefr_level).optional(),
  description: text(1000),
  total_sessions: z.coerce.number().int().min(1).max(500),
  session_minutes: z.coerce.number().int().min(15).max(480),
  price: money("Үнэ буруу байна."),
  is_active: z.coerce.boolean().default(false),
});

export const teacherSchema = z.object({
  full_name: required("Нэр оруулна уу."),
  phone,
  email: z.email("Имэйл хаяг буруу байна.").optional(),
  branch_id: z.uuid().optional(),
  specialties: z.array(z.enum(E.program_type)).default([]),
  hourly_rate: money("Цагийн хөлс буруу байна."),
  employment: z.enum(E.employment_type),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Өнгө буруу байна."),
  hired_on: z.iso.date().optional(),
  is_active: z.coerce.boolean().default(false),
});

export const shiftSchema = z
  .object({
    weekday: z.coerce.number().int().min(1).max(7),
    start_time: z.string().regex(/^\d{2}:\d{2}$/, "Эхлэх цаг оруулна уу."),
    end_time: z.string().regex(/^\d{2}:\d{2}$/, "Дуусах цаг оруулна уу."),
  })
  .refine((s) => s.end_time > s.start_time, { message: "Дуусах цаг эхлэх цагаас хойш байх ёстой." });

export const workLogSchema = z.object({
  work_date: z.iso.date("Огноо буруу байна."),
  hours: z.coerce.number({ error: "Цаг оруулна уу." }).positive("Цаг 0-ээс их байна.").max(24),
  kind: z.enum(E.work_log_kind),
  note: text(300),
});

export const leadSchema = z.object({
  full_name: required("Нэр оруулна уу."),
  phone: z.string({ error: "Утас оруулна уу." }).regex(/^[0-9+\-\s()]{6,20}$/, "Утасны дугаар буруу байна."),
  email: z.email("Имэйл хаяг буруу байна.").optional(),
  source: z.enum(E.lead_source).default("other"),
  interest: z.enum(E.program_type).optional(),
  next_follow_up: z.iso.date().optional(),
  note: text(1000),
});

/** Undefined → null, so clearing a field in an edit form clears the column. */
export function nullable<T extends Record<string, unknown>>(values: T) {
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v === undefined ? null : v])) as {
    [K in keyof T]: undefined extends T[K] ? Exclude<T[K], undefined> | null : T[K];
  };
}
