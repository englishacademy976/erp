import type { PostgrestError } from "@supabase/supabase-js";
import type { z } from "zod";

/** What every Server Action returns to its form. */
export type ActionState = { ok?: boolean; message?: string; error?: string };

/**
 * FormData → plain object for zod. Strings are trimmed, empty strings become undefined,
 * and repeated keys (checkbox groups) become arrays.
 */
export function formObject(fd: FormData) {
  const out: Record<string, unknown> = {};
  for (const [key, raw] of fd.entries()) {
    if (key.startsWith("$ACTION")) continue;
    const value = typeof raw === "string" ? raw.trim() : raw;
    if (key in out) {
      out[key] = ([] as unknown[]).concat(out[key] ?? [], value === "" ? [] : [value]);
    } else {
      out[key] = value === "" ? undefined : value;
    }
  }
  return out;
}

export const invalid = (error: z.ZodError): ActionState => ({ error: error.issues[0]?.message ?? "Мэдээлэл дутуу эсвэл буруу байна." });

/** Plain-language messages for the database errors staff can actually hit. */
export function dbMessage(error: PostgrestError) {
  switch (error.code) {
    case "23505":
      return "Ийм бичлэг аль хэдийн бүртгэгдсэн байна.";
    case "23503":
      return "Холбоотой бичлэг байгаа тул энэ үйлдлийг хийх боломжгүй.";
    case "23514":
      return "Утга зөвшөөрөгдөх хязгаараас гадуур байна.";
    case "42501":
      return "Танд энэ үйлдлийг хийх эрх байхгүй байна.";
    default:
      return `Хадгалж чадсангүй: ${error.message}`;
  }
}

export const failed = (error: PostgrestError): ActionState => ({ error: dbMessage(error) });
