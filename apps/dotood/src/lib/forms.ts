import { getCurrentUser } from "@eam/server/auth";
import { reportError } from "@eam/server/errors";
import type { PostgrestError } from "@supabase/supabase-js";
import { after } from "next/server";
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

/** Plain-language messages for the database errors staff can actually hit. Raw database text never reaches the page. */
export function dbMessage(error: PostgrestError) {
  switch (error.code) {
    case "23505":
      return "Ийм бичлэг аль хэдийн бүртгэгдсэн байна.";
    case "23503":
      return "Холбоотой бичлэг байгаа тул энэ үйлдлийг хийх боломжгүй.";
    case "23P01":
      // Only private.refuse_double_booking raises this, with a sentence for the person.
      return error.details || "Энэ цагт давхцаж байна.";
    case "23514":
      return "Утга зөвшөөрөгдөх хязгаараас гадуур байна.";
    case "42501":
      return "Танд энэ үйлдлийг хийх эрх байхгүй байна.";
    default:
      return "Хадгалж чадсангүй. Дахин оролдоно уу; давтагдвал админд хэлнэ үү.";
  }
}

/** Codes that are ordinary user mistakes; anything else (and every refused permission) is logged for the engineer. */
const EXPECTED = new Set(["23505", "23503", "23514", "23P01"]);

/** For Server Actions: turns a database error into a form message and logs unexpected ones after the response. */
export function failed(error: PostgrestError): ActionState {
  if (!EXPECTED.has(error.code)) {
    after(async () => {
      const user = await getCurrentUser().catch(() => null);
      await reportError({
        app: "web",
        kind: "database",
        message: `${error.code ?? "?"}: ${error.message}${error.details ? ` (${error.details})` : ""}`,
        userId: user?.id,
        userRole: user?.role,
      });
    });
  }
  return { error: dbMessage(error) };
}
