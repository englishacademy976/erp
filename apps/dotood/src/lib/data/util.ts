import type { PostgrestError } from "@supabase/supabase-js";

/** Unwraps a Supabase result, throwing so the nearest error.tsx shows a readable message. */
export function must<T>(result: { data: T | null; error: PostgrestError | null }): T {
  if (result.error) throw new Error(result.error.message);
  return result.data as T;
}

/** Removes characters that would break a PostgREST `or=(...)` filter. */
export function searchTerm(q: string | undefined) {
  const term = (q ?? "").replace(/[,()%*\\]/g, " ").trim();
  return term.length ? term : undefined;
}

export const PAGE_SIZE = 50;

export function pageRange(page: number) {
  const from = (Math.max(page, 1) - 1) * PAGE_SIZE;
  return [from, from + PAGE_SIZE - 1] as const;
}

export type SearchParams = Record<string, string | string[] | undefined>;

export function param(params: SearchParams, key: string) {
  const value = params[key];
  return typeof value === "string" && value.length ? value : undefined;
}
