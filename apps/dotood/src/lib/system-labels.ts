import type { Tone } from "@eam/db";

// Mongolian labels for the technical console.

export const errorKindLabels: Record<string, string> = {
  render: "Хуудас",
  action: "Үйлдэл",
  route: "API",
  proxy: "Proxy",
  client: "Хөтөч",
  database: "Өгөгдлийн сан",
  csp: "CSP",
};

export const errorKindTones: Record<string, Tone> = {
  render: "red",
  action: "amber",
  route: "violet",
  proxy: "violet",
  client: "blue",
  database: "red",
  csp: "neutral",
};

export const appLabels: Record<string, string> = { web: "ERP", portal: "Портал", elselt: "Элсэлт" };

export const auditActionLabels: Record<string, string> = {
  insert: "Нэмсэн",
  update: "Өөрчилсөн",
  delete: "Устгасан",
  event: "Үйл явдал",
};

export const auditActionTones: Record<string, Tone> = { insert: "green", update: "blue", delete: "red", event: "violet" };

export const auditEventLabels: Record<string, string> = {
  account_created: "Данс үүсгэсэн",
  account_disabled: "Данс хаасан",
  account_enabled: "Данс нээсэн",
  engineer_granted: "Инженерийн эрх олгосон",
  sessions_revoked: "Нэвтрэлтийг цуцалсан",
  portal_invited: "Порталд урьсан",
  portal_link_issued: "Нэвтрэх холбоос өгсөн",
  portal_email_changed: "Нэвтрэх имэйл сольсон",
};

export const auditTableLabels: Record<string, string> = {
  profiles: "Данс",
  payments: "Төлбөр",
  expenses: "Зардал",
  enrollments: "Элсэлт",
  students: "Суралцагч",
  teachers: "Багш",
  groups: "Анги",
  courses: "Хөтөлбөр",
  branches: "Салбар",
  guardians: "Асран хамгаалагч",
  xp_events: "XP",
  "auth.sessions": "Нэвтрэлт",
};

export function formatBytes(bytes: number | null | undefined) {
  const n = Number(bytes ?? 0);
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = n / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}
