import { addDays, formatDate, formatNumber } from "@eam/db";

// When does the Supabase plan have to go up? Limits from https://supabase.com/pricing, checked on 2026-12-04.

const MB = 1024 ** 2;
const GB = 1024 ** 3;

export const PLANS = {
  free: { name: "Free", price: 0, database: 500 * MB, storage: GB, users: 50_000 },
  pro: { name: "Pro", price: 25, database: 8 * GB, storage: 100 * GB, users: 100_000 },
} as const;

export type Usage = { database_bytes: number; storage_bytes: number; active_users: number; students: number; cache_bytes: number };
export type Reading = { day: string; database_bytes: number };
export type Limit = { label: string; used: number; limit: number; unit: "bytes" | "people" };

const WEEK = 7;
const PLAN_AHEAD_DAYS = 60;

/**
 * The plan, told by the server's size: a Free project runs on the smallest one, with under half a gigabyte of cache. (A project
 * that has just gone up to Pro keeps that server until it is restarted, and shows as Free until then.)
 */
const planOf = (cacheBytes: number) => PLANS[cacheBytes < 512 * MB ? "free" : "pro"];

/** The day the database reaches its limit at the pace of the last readings, or null while there is no pace to speak of. */
export function fullOn(history: Reading[], limit: number) {
  const last = history.at(-1);
  if (!last || history.length < WEEK) return null;
  const n = history.length;
  const x = history.map((r) => (Date.parse(r.day) - Date.parse(history[0].day)) / 86_400_000);
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / n;
  const y = history.map((r) => Number(r.database_bytes));
  const [mx, my] = [mean(x), mean(y)];
  const perDay = x.reduce((sum, xi, i) => sum + (xi - mx) * (y[i] - my), 0) / x.reduce((sum, xi) => sum + (xi - mx) ** 2, 0);
  if (!(perDay > 0)) return null;
  const days = Math.ceil((limit - Number(last.database_bytes)) / perDay);
  return days > 3650 ? null : addDays(last.day, Math.max(days, 0));
}

/** What to do about the plan, and why, in words. */
export function planVerdict(usage: Usage, history: Reading[]) {
  const plan = planOf(Number(usage.cache_bytes));
  const free = plan === PLANS.free;
  const limits: Limit[] = [
    { label: "Өгөгдлийн сан", used: Number(usage.database_bytes), limit: plan.database, unit: "bytes" },
    { label: "Нэвтэрсэн хүн, сард", used: usage.active_users, limit: plan.users, unit: "people" },
    { label: "Файл", used: Number(usage.storage_bytes), limit: plan.storage, unit: "bytes" },
  ];
  const fullest = limits.reduce((a, b) => (b.used / b.limit > a.used / a.limit ? b : a));
  const share = fullest.used / fullest.limit;
  const full = fullOn(history, plan.database);
  const latest = history.at(-1)?.day;
  const soon = full !== null && latest !== undefined && full <= addDays(latest, PLAN_AHEAD_DAYS);

  const room = `Хамгийн их дүүрсэн нь ${fullest.label.toLowerCase()}: ${formatNumber(share * 100, share < 0.1 ? 1 : 0)}%.`;
  const pace = full
    ? `Энэ хурдаар ${formatDate(full)}-нд дүүрнэ.`
    : history.length < WEEK
      ? `Өсөлтийн тооцоо ${WEEK - history.length} хоногийн дараа гарна.`
      : "Одоогийн хурдаар дүүрэх аюул алга.";

  if (share >= 0.9) {
    return {
      plan,
      limits,
      level: "now" as const,
      title: free ? "Одоо Pro багц руу ахиулна уу" : "Одоо диск нэмнэ үү",
      reasons: [room, "Хязгаар дүүрвэл Supabase үйлчилгээгээ хязгаарлаж болно."],
    };
  }
  if (share >= 0.7 || soon) return { plan, limits, level: "soon" as const, title: "Багцаа ахиулахаар төлөвлөнө үү", reasons: [room, pace] };
  if (free && usage.students > 0) {
    return {
      plan,
      limits,
      level: "soon" as const,
      title: "Pro багц руу ахиулахыг зөвлөж байна",
      reasons: [`Багтаамж хангалттай. ${room}`, "Харин сурагчдын бодит мэдээлэл орсон, Free багц түүнийг өдөр бүр нөөцөлдөггүй."],
    };
  }
  return {
    plan,
    limits,
    level: "safe" as const,
    title: `${plan.name} багц хангалттай`,
    reasons: [room, pace, ...(free ? ["Сурагчид бүртгэгдэж эхлэхэд нөөцлөлтийн төлөө Pro багцыг санал болгоно."] : [])],
  };
}
