"use server";

import { ubInstant, ubToday, addDays } from "@eam/db";
import { createAdminClient } from "@eam/server/admin";
import { reportError } from "@eam/server/errors";
import { clientIp, underLimit } from "@eam/server/rate-limit";
import { z } from "zod";
import { COURSES } from "@/lib/academy";

export type RegisterState = { ok?: boolean; firstName?: string; phone?: string; error?: string; field?: "last" | "first" | "phone" | "phone2" | "course" };

const name = (what: string) =>
  z
    .string()
    .trim()
    .min(1, `${what} бичнэ үү.`)
    .max(60, `${what} хэт урт байна.`)
    .regex(/^\p{L}[\p{L}\s.'-]*$/u, `${what} зөвхөн үсгээр бичнэ үү.`);

/** Mongolian numbers have eight digits; a +976 in front, spaces and dashes are fine. */
const number = (message: string) =>
  z
    .string()
    .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+?976)/, ""))
    .pipe(z.string().regex(/^\d{8}$/, message));

const schema = z.object({
  last: name("Овгоо"),
  first: name("Нэрээ"),
  phone: number("Утасны дугаараа 8 оронтойгоор бичнэ үү."),
  phone2: z.union([z.literal(""), number("Хоёр дахь дугаараа 8 оронтойгоор бичнэ үү.")]),
  course: z.enum(Object.keys(COURSES) as [keyof typeof COURSES], { error: "Суралцах чиглэлээ сонгоно уу." }),
});

/**
 * A registration from the public site becomes a new lead on the training office's and the information officer's admissions board,
 * due for a call today. A public endpoint: a hidden field turns bots away, each address may send five an hour, and the same
 * phone within a day is one registration. Nothing is read back to the visitor.
 */
export async function register(_: RegisterState, fd: FormData): Promise<RegisterState> {
  if (String(fd.get("company") ?? "")) return { ok: true }; // filled in by bots only
  const parsed = schema.safeParse({
    last: fd.get("last"),
    first: fd.get("first"),
    phone: fd.get("phone"),
    phone2: String(fd.get("phone2") ?? "").trim(),
    course: fd.get("course"),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { error: issue?.message ?? "Мэдээллээ шалгана уу.", field: issue?.path[0] as RegisterState["field"] };
  }
  if (!(await underLimit("registration", await clientIp(), 5, 3600))) {
    return { error: "Олон удаа илгээсэн байна. Түр хүлээгээд дахин оролдоно уу, эсвэл утсаар холбогдоорой." };
  }
  const { last, first, phone, course } = parsed.data;
  const phone2 = parsed.data.phone2 && parsed.data.phone2 !== phone ? parsed.data.phone2 : null;
  try {
    const admin = createAdminClient();
    const today = ubToday();
    const { data: earlier } = await admin
      .from("leads")
      .select("id")
      .eq("phone", phone)
      .gte("created_at", ubInstant(addDays(today, -1)).toISOString())
      .limit(1);
    if (!earlier?.length) {
      const { error } = await admin.from("leads").insert({
        full_name: `${last} ${first}`,
        phone,
        alt_phone: phone2,
        source: "website",
        interest: course === "ielts" ? "ielts" : null,
        note: `Элсэлтийн сайтаас: ${COURSES[course].title}`,
        next_follow_up: today,
      });
      if (error) throw new Error(error.message);
    }
  } catch (error) {
    await reportError({ app: "elselt", kind: "action", message: error instanceof Error ? error.message : String(error), route: "/" });
    return { error: "Одоогоор хадгалж чадсангүй. Дахин оролдоно уу, эсвэл утсаар холбогдоорой." };
  }
  return { ok: true, firstName: first, phone };
}
