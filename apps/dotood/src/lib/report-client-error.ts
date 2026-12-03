/**
 * From an error boundary: sends a browser-side error to the engineer's log. Errors that carry a digest were thrown on
 * the server and are already logged by instrumentation.ts, so they are skipped here.
 */
export function reportClientError(error: unknown) {
  const err = error as { message?: unknown; stack?: unknown; digest?: unknown } | null;
  if (!err || typeof err.digest === "string") return;
  try {
    void fetch("/api/client-errors", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        message: String(err.message ?? err).slice(0, 1000),
        stack: typeof err.stack === "string" ? err.stack.slice(0, 4000) : undefined,
        path: window.location.pathname,
      }),
    });
  } catch {
    // Reporting must never break the error page.
  }
}
