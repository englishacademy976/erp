import "server-only";
import type { Database } from "@eam/db";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { must } from "./util";

// The teacher's area. Every function behind it checks in the database that the caller teaches the class, so a page only
// has to check the role. Cached per request: the sidebar, a page's header and its body share one fetch.

// The generated types cannot tell which columns of a function's result may be null, so those are named here.
type Functions = Database["public"]["Functions"];
type Row<F extends keyof Functions> = Functions[F]["Returns"] extends (infer R)[] ? R : never;
type Nullable<T, K extends keyof T> = Omit<T, K> & { [P in K]: T[P] | null };

export type TeacherClass = Nullable<Row<"teacher_classes">, "level" | "room_name" | "next_lesson_id" | "next_lesson_at">;
export type ClassStudent = Nullable<Row<"class_progress">, "level" | "homework_percent">;
export type ClassAccess = Nullable<Row<"class_access">, "contact_email" | "profile_id" | "login_email" | "last_sign_in_at">;
export type ClassWord = Nullable<Row<"class_words">, "phonetic" | "part_of_speech" | "example">;
export type ClassLesson = Nullable<Row<"class_lessons">, "topic" | "room_name">;
export type HomeworkRow = Nullable<Row<"teacher_homework">, "max_score">;
export type HandIn = Nullable<
  Row<"homework_board">,
  "submission_id" | "status" | "answer" | "link_url" | "submitted_at" | "score" | "feedback" | "reviewed_at"
>;

/**
 * The signed-in teacher's current classes, their own first, each with what needs doing. Homework belongs to the class's own
 * teacher, so a class they only cover has none to review here, as in getTeacherHomework().
 */
export const getTeacherClasses = cache(async (): Promise<TeacherClass[]> => {
  const supabase = await createClient();
  return must(await supabase.rpc("teacher_classes")).map((c) => (c.is_own ? c : { ...c, to_review: 0, open_homework: 0 }));
});

/** Whether the class is the signed-in teacher's own: they have its current stage, or a later one. */
export const isOwnClass = async (id: string) => Boolean((await getTeacherClasses()).find((c) => c.id === id)?.is_own);

/** One class with its course, room and timetable (the office sets these). Null: no such class, or not theirs. */
export const getClass = cache(async (id: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("group_overview").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});

/** Every current student of a class with their attendance, homework, words and XP. */
export const getClassProgress = cache(async (groupId: string): Promise<ClassStudent[]> => {
  const supabase = await createClient();
  return must(await supabase.rpc("class_progress", { p_group: groupId }));
});

/** Who of the class can sign in to the student site, and with which Gmail. Only for the class's own teacher (and the office). */
export async function getClassAccess(groupId: string): Promise<ClassAccess[]> {
  const supabase = await createClient();
  return must(await supabase.rpc("class_access", { p_group: groupId }));
}

/** The class's daily-word plan, or null when its course has no daily words. */
export const getClassWordPlan = cache(async (groupId: string) => {
  const supabase = await createClient();
  return must(await supabase.rpc("class_word_plan", { p_group: groupId }))[0] ?? null;
});

/** One day's words and how many of the class know each. */
export async function getClassWords(groupId: string, day: number): Promise<ClassWord[]> {
  const supabase = await createClient();
  return must(await supabase.rpc("class_words", { p_group: groupId, p_day: day }));
}

/** The latest XP the class earned or was given, newest first. */
export async function getClassXpEvents(studentIds: string[], limit = 20) {
  if (!studentIds.length) return [];
  const supabase = await createClient();
  return must(
    await supabase
      .from("xp_events")
      .select("id, student_id, points, note, created_at, xp_sources(label)")
      .in("student_id", studentIds)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(limit),
  );
}

/** A class's lessons in order, each with how many were marked (0: register not taken) and how many came. */
export async function getClassLessons(groupId: string): Promise<ClassLesson[]> {
  const supabase = await createClient();
  return must(await supabase.rpc("class_lessons", { p_group: groupId }));
}

/** One class's homework, or everything in the teacher's own classes. Newest deadline first. */
export const getTeacherHomework = cache(async (groupId?: string): Promise<HomeworkRow[]> => {
  const supabase = await createClient();
  return must(await supabase.rpc("teacher_homework", groupId ? { p_group: groupId } : {}));
});

/** One homework with its students' hand-ins. Null: no such homework, or not their class. */
export const getHomeworkBoard = cache(async (id: string) => {
  const supabase = await createClient();
  const { data: homework, error } = await supabase
    .from("homework")
    .select("id, title, instructions, skill, resource_url, due_at, max_score, created_at, group_id, groups(code, courses(name))")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!homework) return null;
  const students: HandIn[] = must(await supabase.rpc("homework_board", { p_homework: id }));
  return { homework, students };
});

/** When each class next meets: the deadline "until the next lesson" uses. A lesson already under way does not count. */
export async function getNextLessons(groupIds: string[]) {
  const next = new Map<string, string>();
  if (!groupIds.length) return next;
  const supabase = await createClient();
  const now = Date.now();
  const rows = must(
    await supabase
      .from("class_sessions")
      .select("group_id, starts_at")
      .in("group_id", groupIds)
      .neq("status", "cancelled")
      .gt("starts_at", new Date(now).toISOString())
      .lt("starts_at", new Date(now + 30 * 86_400_000).toISOString())
      .order("starts_at"),
  );
  for (const r of rows) if (!next.has(r.group_id)) next.set(r.group_id, r.starts_at);
  return next;
}
