/** What a form's server action returns: an error to show, or success with an optional message. */
export type FormState = { ok?: boolean; error?: string; message?: string };

/** The first zod issue as the form's error. */
export function firstIssue(error: { issues: { message: string }[] }): FormState {
  return { error: error.issues[0]?.message ?? "Мэдээллээ шалгаад дахин оролдоно уу." };
}
