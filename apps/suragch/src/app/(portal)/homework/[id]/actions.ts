"use server";

import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requirePortalUser } from "@/lib/auth";
import { firstIssue, type FormState } from "@/lib/form";

const schema = z
  .object({
    id: z.uuid("Даалгавар олдсонгүй."),
    answer: z
      .string()
      .max(20000, "Хариулт 20 000 тэмдэгтээс ихгүй байна.")
      .transform((v) => v.trim()),
    link: z
      .string()
      .trim()
      .max(500, "Холбоос хэт урт байна.")
      .refine((v) => v === "" || /^https:\/\/\S+$/.test(v), "Холбоос https:// -ээр эхэлнэ."),
  })
  .refine((v) => v.answer !== "" || v.link !== "", { message: "Хариултаа бичих эсвэл холбоос оруулна уу." });

/** Hands in (or replaces, until the teacher marks it) the student's answer. */
export async function submitHomework(_: FormState, fd: FormData): Promise<FormState> {
  await requirePortalUser();
  const parsed = schema.safeParse({ id: fd.get("id"), answer: fd.get("answer") ?? "", link: fd.get("link") ?? "" });
  if (!parsed.success) return firstIssue(parsed.error);
  const supabase = await createClient();
  const { data: onTime, error } = await supabase.rpc("portal_submit_homework", {
    p_id: parsed.data.id,
    p_answer: parsed.data.answer,
    p_link: parsed.data.link,
  });
  if (error) {
    if (error.message.includes("already been marked")) return { error: "Багш дүгнэсэн тул хариултаа өөрчлөх боломжгүй." };
    if (error.message.includes("Not your homework")) return { error: "Энэ даалгавар таны одоогийн ангийнх биш." };
    return { error: "Илгээж чадсангүй. Сүлжээгээ шалгаад дахин оролдоно уу." };
  }
  refresh();
  return { ok: true, message: onTime ? "Хугацаандаа илгээлээ." : "Илгээлээ. Хугацаа хэтэрсэн ч багш таны хариултыг харна." };
}
