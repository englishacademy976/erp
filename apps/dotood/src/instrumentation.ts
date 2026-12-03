import type { Instrumentation } from "next";

/** Server-side errors (render, server action, route handler, proxy) go to the engineer's error log. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { reportRequestError } = await import("@eam/server/errors");
  await reportRequestError("web", error, request, context);
};
