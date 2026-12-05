import { z } from "zod";

/** What a form's server action returns: an error to show, or success with an optional message. */
export type FormState = { ok?: boolean; error?: string; message?: string };

/** The first zod issue as the form's error. */
export function firstIssue(error: { issues: { message: string }[] }): FormState {
  return { error: error.issues[0]?.message ?? "Мэдээллээ шалгаад дахин оролдоно уу." };
}

/** A Mongolian number as typed: spaces, dashes and +976 go, the eight digits stay (the database checks it again). */
export const phoneField = z
  .string()
  .max(30)
  .transform((v) => v.replace(/[\s\-()]/g, "").replace(/^\+?976(?=\d{8}$)/, ""))
  .pipe(z.string().regex(/^\d{8}$/, "Утасны дугаараа 8 оронтойгоор бичнэ үү."));
