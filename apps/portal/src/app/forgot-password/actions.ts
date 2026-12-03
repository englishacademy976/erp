"use server";

import { createAdminClient } from "@eam/server/admin";
import { reportError } from "@eam/server/errors";
import { clientIp, underLimit } from "@eam/server/rate-limit";
import { after } from "next/server";
import { z } from "zod";
import { firstIssue, type FormState } from "@/lib/form";

const schema = z.object({
  email: z.email("Имэйл хаягаа зөв оруулна уу.").max(200),
  note: z.string().trim().max(300, "Тайлбар 300 тэмдэгтээс ихгүй байна."),
});

// The same answer whether or not the email belongs to a student, so the form cannot be used to find accounts.
const RECEIVED: FormState = {
  ok: true,
  message: "Хүсэлтийг хүлээж авлаа. Энэ имэйл сурагчийн бүртгэлтэй бол сургалтын алба танд шинэ нэвтрэх холбоос өгнө.",
};

/**
 * A forgotten password: the academy sends no email yet, so this files a "password reset" request for the training office,
 * which answers with a new one-time sign-in link. Rate-limited per address and per email; the office sees at most one
 * pending reset per student.
 */
export async function requestPasswordReset(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = schema.safeParse({
    email: String(fd.get("email") ?? "")
      .trim()
      .toLowerCase(),
    note: fd.get("note") ?? "",
  });
  if (!parsed.success) return firstIssue(parsed.error);
  const { email, note } = parsed.data;

  const ip = await clientIp();
  const [byAddress, byEmail] = await Promise.all([underLimit("password", `forgot|ip|${ip}`, 5, 3600), underLimit("password", `forgot|${email}`, 3, 86400)]);
  if (!byAddress) return { error: "Хэт олон удаа оролдлоо. Нэг цагийн дараа дахин оролдоно уу." };
  if (!byEmail) return RECEIVED;

  try {
    const admin = createAdminClient();
    const { data: profile } = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
    if (profile?.role !== "student") return RECEIVED;
    const { data: student } = await admin.from("students").select("id").eq("profile_id", profile.id).maybeSingle();
    if (!student) return RECEIVED;
    const { count } = await admin
      .from("student_requests")
      .select("id", { count: "exact", head: true })
      .eq("student_id", student.id)
      .eq("kind", "password_reset")
      .eq("status", "pending");
    if (count) return RECEIVED;
    const { error } = await admin.from("student_requests").insert({
      student_id: student.id,
      kind: "password_reset",
      details: note ? `Нэвтрэх хуудаснаас ирсэн. Тайлбар: ${note}` : "Нэвтрэх хуудаснаас ирсэн. Шинэ нэвтрэх холбоос өгнө үү.",
    });
    if (error) throw new Error(error.message);
  } catch (error) {
    after(() =>
      reportError({ app: "portal", kind: "action", route: "/forgot-password", message: `password reset request failed: ${(error as Error).message}` }),
    );
  }
  return RECEIVED;
}
