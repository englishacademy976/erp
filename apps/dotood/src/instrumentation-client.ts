// Browser errors that no error boundary catches (event handlers, timers, promise rejections) go to the engineer's error
// log. At most five reports per page load; the server also rate-limits and redacts them.
let sent = 0;

function report(message: unknown, stack?: unknown) {
  if (sent >= 5) return;
  sent++;
  try {
    const body = JSON.stringify({
      message: String(message ?? "Unknown error").slice(0, 1000),
      stack: typeof stack === "string" ? stack.slice(0, 4000) : undefined,
      path: window.location.pathname,
    });
    const blob = new Blob([body], { type: "application/json" });
    if (!navigator.sendBeacon?.("/api/client-errors", blob)) {
      void fetch("/api/client-errors", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } });
    }
  } catch {
    // Reporting must never break the page.
  }
}

window.addEventListener("error", (event) => report(event.message, event.error?.stack));
window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason as { message?: unknown; stack?: unknown } | undefined;
  report(reason?.message ?? reason, reason?.stack);
});

export {};
