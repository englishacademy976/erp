import type { Instrumentation } from "next";

/** Server-side errors go to the engineer's error log, labelled as the admissions site. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportRequestError } = await import("@eam/server/errors");
  await reportRequestError("elselt", error, request, context);
};
