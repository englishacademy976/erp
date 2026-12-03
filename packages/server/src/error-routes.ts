import "server-only";
import { getCurrentUser } from "./auth";
import { reportError, stripQuery, type AppName } from "./errors";
import { clientIp, underLimit } from "./rate-limit";

const MAX_BODY = 8_000;
const noContent = (status = 204) => new Response(null, { status });

/** Only the app's own pages may report: rejects cross-site posts. */
function sameOrigin(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = request.headers.get("origin");
  return origin != null && origin === new URL(request.url).origin;
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY) return null;
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const str = (value: unknown) => (typeof value === "string" ? value : null);

/** POST /api/client-errors: a browser error (window.onerror, an unhandled rejection or an error boundary). */
export async function handleClientError(app: AppName, request: Request): Promise<Response> {
  if (!sameOrigin(request)) return noContent(403);
  const body = await readJson(request);
  const message = str(body?.message);
  if (!body || !message) return noContent(400);
  const user = await getCurrentUser().catch(() => null);
  if (!(await underLimit("client_error", user?.id ?? (await clientIp()), 30, 600))) return noContent(429);
  await reportError({
    app,
    kind: "client",
    message,
    stack: str(body.stack),
    digest: str(body.digest),
    path: str(body.path),
    userId: user?.id,
    userRole: user?.role,
    userAgent: request.headers.get("user-agent"),
  });
  return noContent();
}

/** POST /api/csp-report: Content-Security-Policy violation reports (report-uri). */
export async function handleCspReport(app: AppName, request: Request): Promise<Response> {
  const body = await readJson(request);
  const report = body?.["csp-report"] as Record<string, unknown> | undefined;
  if (!report) return noContent();
  if (!(await underLimit("client_error", `csp|${await clientIp()}`, 20, 600))) return noContent(429);
  const directive = str(report["effective-directive"]) ?? str(report["violated-directive"]) ?? "csp";
  const blocked = str(report["blocked-uri"]) ?? "inline";
  let path: string | null = null;
  try {
    path = new URL(str(report["document-uri"]) ?? "").pathname;
  } catch {
    path = null;
  }
  await reportError({
    app,
    kind: "csp",
    message: `${directive} blocked ${stripQuery(blocked)}`,
    path,
    userAgent: request.headers.get("user-agent"),
  });
  return noContent();
}
