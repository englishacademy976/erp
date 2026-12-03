"use server";

import { createClient } from "@eam/server/supabase";
import { refresh } from "next/cache";
import { z } from "zod";
import { requirePortalUser } from "@/lib/auth";

export type MarkResult = { ok: true; known: number; total: number; completed: boolean; justCompleted: boolean; streak: number } | { ok: false; error: string };

const schema = z.object({ wordId: z.number().int().positive(), known: z.boolean() });

/**
 * Marks one word known or still learning. The page keeps its own state, so nothing re-renders per word; only the first
 * time a day is finished does the page refresh, for the XP, streak and badges it earned.
 */
export async function markWord(wordId: number, known: boolean): Promise<MarkResult> {
  await requirePortalUser();
  const parsed = schema.safeParse({ wordId, known });
  if (!parsed.success) return { ok: false, error: "Буруу үг байна." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("portal_vocab_mark", { p_word: parsed.data.wordId, p_known: parsed.data.known });
  const row = data?.[0];
  if (error || !row) return { ok: false, error: "Хадгалж чадсангүй. Сүлжээгээ шалгаад дахин оролдоно уу." };
  if (row.just_completed) refresh();
  return { ok: true, known: row.known, total: row.total, completed: row.completed, justCompleted: row.just_completed, streak: row.streak };
}
