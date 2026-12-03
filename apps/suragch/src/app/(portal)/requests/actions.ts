"use server";

import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requirePortalUser } from "@/lib/auth";
import { firstIssue, type FormState } from "@/lib/form";
import { REQUEST_KINDS, STUDENT_REQUEST_KINDS } from "@/lib/requests";

const date = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Огноогоо сонгоно уу.")
  .or(z.literal("").transform(() => null));

const schema = z
  .object({
    kind: z.enum(STUDENT_REQUEST_KINDS, "Хүсэлтийн төрлөө сонгоно уу."),
    from: date,
    to: date,
    details: z.string().trim().min(3, "Хүсэлтээ товч тайлбарлана уу.").max(2000, "Тайлбар 2000 тэмдэгтээс ихгүй байна."),
  })
  .superRefine((v, ctx) => {
    const needs = REQUEST_KINDS[v.kind].dates;
    if (needs !== "none" && !v.from) ctx.addIssue({ code: "custom", message: `${REQUEST_KINDS[v.kind].fromLabel}-өө сонгоно уу.` });
    if (needs === "range" && !v.to) ctx.addIssue({ code: "custom", message: "Дуусах өдрөө сонгоно уу." });
    if (v.from && v.to && v.to < v.from) ctx.addIssue({ code: "custom", message: "Дуусах өдөр эхлэх өдрөөс хойш байна." });
  });

/** Sends a request to the training office, then shows the list with it on top. */
export async function createRequest(_: FormState, fd: FormData): Promise<FormState> {
  await requirePortalUser();
  const parsed = schema.safeParse({ kind: fd.get("kind"), from: fd.get("from") ?? "", to: fd.get("to") ?? "", details: fd.get("details") ?? "" });
  if (!parsed.success) return firstIssue(parsed.error);
  const { kind, from, to, details } = parsed.data;
  const needs = REQUEST_KINDS[kind].dates;
  const supabase = await createClient();
  // The generated types mark every SQL argument as required text; the function takes null for "no date".
  const optionalDate = (value: string | null) => value as string;
  const { error } = await supabase.rpc("portal_create_request", {
    p_kind: kind,
    p_from: optionalDate(needs === "none" ? null : from),
    p_to: optionalDate(needs === "range" || needs === "from-optional-to" ? to : null),
    p_details: details,
  });
  if (error) {
    if (error.message.includes("5 pending")) return { error: "Хүлээгдэж буй 5 хүсэлт байна. Хариу ирэхийг хүлээнэ үү." };
    if (error.message.includes("at most 14 days ago")) return { error: "Чөлөө 14 хоногийн өмнөхөөс эхэлж, 31 хоногоос ихгүй байна." };
    return { error: "Илгээж чадсангүй. Дахин оролдоно уу." };
  }
  redirect("/requests?sent=1");
}

/** Withdraws one of the student's pending requests. */
export async function cancelRequest(fd: FormData) {
  await requirePortalUser();
  const id = z.uuid().safeParse(fd.get("id"));
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.rpc("portal_cancel_request", { p_id: id.data });
  refresh();
}
