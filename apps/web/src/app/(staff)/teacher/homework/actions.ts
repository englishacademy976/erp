"use server";

import { Constants, ubInstant } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import { getNextLessons } from "@/lib/data/teaching";
import { failed, formObject, invalid, type ActionState } from "@/lib/forms";

// Homework is the teacher's: RLS lets them write it only for classes they teach, and review_homework() checks again.

const details = {
  title: z.string({ error: "Даалгаврын нэрийг бичнэ үү." }).min(2, "Даалгаврын нэрийг бичнэ үү.").max(160, "Нэр хэт урт байна."),
  skill: z.enum(Constants.public.Enums.homework_skill, { error: "Төрлийг сонгоно уу." }),
  instructions: z.string().max(4000, "Заавар 4000 тэмдэгтээс урт байна.").optional(),
  resource_url: z
    .string()
    .max(500, "Холбоос хэт урт байна.")
    .regex(/^https:\/\/\S+$/, "Холбоос https:// гэж эхэлнэ.")
    .optional(),
  max_score: z.coerce.number("Дээд оноо тоо байна.").positive("Дээд оноо 0-ээс их байна.").max(1000, "Дээд оноо 1000 хүртэл.").optional(),
};
const deadline = {
  due_date: z.iso.date("Дуусах өдрийг сонгоно уу."),
  due_time: z.string().regex(/^\d{2}:\d{2}$/, "Дуусах цагийг сонгоно уу."),
};

const createSchema = z.object({
  ...details,
  classes: z.preprocess((v) => (typeof v === "string" ? [v] : v), z.array(z.uuid(), "Ядаж нэг анги сонгоно уу.").min(1, "Ядаж нэг анги сонгоно уу.").max(30)),
  due: z.enum(["next", "date"]),
});

/** Null columns are written as null, so clearing a field in the edit form clears it in the database. */
const columns = (d: { instructions?: string; resource_url?: string; max_score?: number }) => ({
  instructions: d.instructions ?? null,
  resource_url: d.resource_url ?? null,
  max_score: d.max_score ?? null,
});

/** Sets the same homework for one or several classes, due on a date or when each class next meets. */
export async function createHomework(_: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(["teacher"]);
  const form = formObject(fd);
  const parsed = createSchema.safeParse(form);
  if (!parsed.success) return invalid(parsed.error);
  const { classes, due, ...homework } = parsed.data;
  const groupIds = [...new Set(classes)];

  let dueFor: (groupId: string) => string | undefined;
  if (due === "next") {
    const next = await getNextLessons(groupIds);
    if (groupIds.some((id) => !next.has(id))) return { error: "Сонгосон ангийн аль нэгэнд товлосон хичээл алга. Дуусах өдрийг өөрөө сонгоно уу." };
    dueFor = (id) => next.get(id);
  } else {
    const when = z.object(deadline).safeParse(form);
    if (!when.success) return invalid(when.error);
    const instant = ubInstant(when.data.due_date, when.data.due_time);
    if (instant.getTime() <= Date.now()) return { error: "Дуусах хугацаа өнгөрсөн байна." };
    dueFor = () => instant.toISOString();
  }

  const supabase = await createClient();
  const rows = groupIds.map((group_id) => ({ ...homework, ...columns(homework), group_id, due_at: dueFor(group_id)! }));
  const { error } = await supabase.from("homework").insert(rows);
  if (error) return failed(error);
  refresh();
  return { ok: true, message: rows.length > 1 ? `${rows.length} ангид даалгавар өглөө.` : "Даалгавар өглөө." };
}

export async function updateHomework(id: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(["teacher"]);
  if (!z.uuid().safeParse(id).success) return { error: "Даалгавар олдсонгүй." };
  const parsed = z.object({ ...details, ...deadline }).safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const { due_date, due_time, ...homework } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("homework")
    .update({ ...homework, ...columns(homework), due_at: ubInstant(due_date, due_time).toISOString() })
    .eq("id", id)
    .select("id");
  if (error) return failed(error);
  if (!data.length) return { error: "Даалгавар олдсонгүй." };
  refresh();
  return { ok: true, message: "Даалгаврыг заслаа." };
}

/** Only before anyone has handed it in: deleting homework deletes the students' work with it. */
export async function deleteHomework(id: string): Promise<ActionState> {
  await requireRole(["teacher"]);
  if (!z.uuid().safeParse(id).success) return { error: "Даалгавар олдсонгүй." };
  const supabase = await createClient();
  const { count, error: readError } = await supabase.from("homework_submissions").select("id", { count: "exact", head: true }).eq("homework_id", id);
  if (readError) return failed(readError);
  if (count) return { error: "Сурагч хариугаа илгээсэн тул устгах боломжгүй. Оронд нь засна уу." };
  const { error } = await supabase.from("homework").delete().eq("id", id);
  if (error) return failed(error);
  redirect("/teacher/homework");
}

const reviewSchema = z
  .object({
    score: z.coerce.number("Оноо тоо байна.").min(0, "Оноо 0-ээс багагүй байна.").max(1000, "Оноо хэт их байна.").optional(),
    feedback: z.string().max(4000, "Сэтгэгдэл хэт урт байна.").optional(),
  })
  .refine((r) => r.score !== undefined || r.feedback, "Оноо эсвэл сэтгэгдэл бичнэ үү.");

export async function reviewHomework(submissionId: string, _: ActionState, fd: FormData): Promise<ActionState> {
  await requireRole(["teacher"]);
  if (!z.uuid().safeParse(submissionId).success) return { error: "Хариулт олдсонгүй." };
  const parsed = reviewSchema.safeParse(formObject(fd));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_homework", {
    p_submission: submissionId,
    // The generated types say these are required; both are nullable in the function, which wants at least one.
    p_score: (parsed.data.score ?? null) as number,
    p_feedback: (parsed.data.feedback ?? null) as string,
  });
  if (error) {
    if (error.code === "22023") return { error: "Оноо энэ даалгаврын дээд онооноос их байна." };
    return failed(error);
  }
  refresh();
  return { ok: true, message: "Дүгнэлээ." };
}
