// Writes errors to public.app_errors for the engineer's console.
//
// No "server-only" import: instrumentation.ts loads this module outside the React server graph. It only reads server
// env (SUPABASE_SECRET_KEY), which Next.js never inlines into browser bundles, so a stray client import leaks nothing.
//
// What is stored is an allowlist: app, kind, route, path WITHOUT the query string, method, a redacted message and stack,
// the digest, the user's id and role, the user agent and the release. Never cookies, headers, bodies, tokens or form data.
import { createHash } from "node:crypto";
import type { AppRole } from "@eam/core";
import type { Database } from "@eam/db";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./env";

export type AppName = "web" | "portal" | "elselt";
export type ErrorKind = "render" | "action" | "route" | "proxy" | "client" | "database" | "csp";

export type ErrorReport = {
  app: AppName;
  kind: ErrorKind;
  message: string;
  route?: string | null;
  path?: string | null;
  method?: string | null;
  digest?: string | null;
  stack?: string | null;
  userId?: string | null;
  userRole?: AppRole | null;
  userAgent?: string | null;
};

const REDACTIONS: [RegExp, string][] = [
  [/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[jwt]"],
  [/\b(sb_secret|sb_publishable|sbp|vcp|vca)_[\w-]+/g, "[secret]"],
  [/(token_hash|access_token|refresh_token|code|password)=[^&\s"']+/gi, "$1=[redacted]"],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]"],
  [/[А-ЯЁӨҮа-яёөү]{2}\d{8}/g, "[register]"],
  [/(?<![\w-])\+?(976[\s-]?)?\d{8}(?![\w-])/g, "[phone]"],
];

/** Removes tokens, keys, emails, register and phone numbers from free text. */
export function redact(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTIONS) out = out.replace(pattern, replacement);
  return out;
}

/** A path without its query string or fragment (those can carry one-time tokens or search terms). */
export function stripQuery(path: string | null | undefined): string | null {
  if (!path) return null;
  return path.split(/[?#]/)[0]!.slice(0, 300);
}

/** Groups occurrences of the same error: ids and numbers are replaced before hashing. */
export function fingerprintOf(report: Pick<ErrorReport, "app" | "kind" | "route" | "message">): string {
  const normalized = report.message
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "<id>")
    .replace(/\d+/g, "<n>")
    .slice(0, 300);
  return createHash("sha256")
    .update(`${report.app}|${report.kind}|${report.route ?? ""}|${normalized}`)
    .digest("hex")
    .slice(0, 32);
}

let writer: SupabaseClient<Database> | null = null;
function getWriter() {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !supabaseUrl) return null;
  writer ??= createClient<Database>(supabaseUrl, secret, { auth: { autoRefreshToken: false, persistSession: false } });
  return writer;
}

const timeout = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Stores one error. Never throws and never waits more than 1.5 s, so a database outage cannot cascade. */
export async function reportError(report: ErrorReport): Promise<void> {
  try {
    const db = getWriter();
    if (!db) return;
    const message = redact(report.message || "(no message)").slice(0, 2000);
    const route = report.route ? report.route.slice(0, 300) : null;
    const row: Database["public"]["Tables"]["app_errors"]["Insert"] = {
      app: report.app,
      kind: report.kind,
      route,
      path: stripQuery(report.path),
      method: report.method?.slice(0, 10) ?? null,
      message,
      digest: report.digest?.slice(0, 100) ?? null,
      stack: report.stack ? redact(report.stack).slice(0, 8000) : null,
      fingerprint: fingerprintOf({ app: report.app, kind: report.kind, route, message }),
      user_id: report.userId ?? null,
      user_role: report.userRole ?? null,
      user_agent: report.userAgent?.slice(0, 300) ?? null,
      release: (process.env.VERCEL_GIT_COMMIT_SHA ?? "local").slice(0, 12),
    };
    await Promise.race([db.from("app_errors").insert(row), timeout(1500)]);
  } catch {
    // The reporter must never become a source of errors itself.
  }
}

/**
 * Who made a request, read from the Supabase session cookie without verifying it. Only for labelling error reports,
 * never for authorization.
 */
export function userFromCookieHeader(cookieHeader: string | null | undefined): { id: string | null; role: AppRole | null } {
  const none = { id: null, role: null };
  if (!cookieHeader) return none;
  try {
    const parts = new Map<string, string>();
    for (const pair of cookieHeader.split(/;\s*/)) {
      const eq = pair.indexOf("=");
      if (eq > 0) parts.set(pair.slice(0, eq), decodeURIComponent(pair.slice(eq + 1)));
    }
    const base = [...parts.keys()].find((name) => /^sb-[a-z0-9]+-auth-token(\.0)?$/.test(name))?.replace(/\.0$/, "");
    if (!base) return none;
    // Large sessions are split into numbered chunks (name.0, name.1, …).
    let raw = parts.get(base) ?? "";
    if (!raw) for (let i = 0; parts.has(`${base}.${i}`); i++) raw += parts.get(`${base}.${i}`);
    const json = raw.startsWith("base64-") ? Buffer.from(raw.slice(7), "base64url").toString("utf8") : raw;
    const accessToken: unknown = JSON.parse(json)?.access_token;
    if (typeof accessToken !== "string") return none;
    const payload = JSON.parse(Buffer.from(accessToken.split(".")[1] ?? "", "base64url").toString("utf8"));
    return { id: typeof payload.sub === "string" ? payload.sub : null, role: (payload.app_metadata?.role as AppRole | undefined) ?? null };
  } catch {
    return none;
  }
}

type RequestErrorContext = { routePath?: string; routeType?: "render" | "route" | "action" | "proxy" };
type RequestInfo = { path: string; method: string; headers: Record<string, string | string[] | undefined> };

/** For instrumentation.ts onRequestError: a server-side render, action, route handler or proxy error. */
export async function reportRequestError(app: AppName, error: unknown, request: RequestInfo, context: RequestErrorContext) {
  const err = error instanceof Error ? error : new Error(String(error));
  const header = (name: string) => {
    const value = request.headers[name];
    return Array.isArray(value) ? value.join("; ") : value;
  };
  const user = userFromCookieHeader(header("cookie"));
  await reportError({
    app,
    kind: context.routeType ?? "render",
    message: err.message,
    stack: err.stack,
    digest: (err as Error & { digest?: string }).digest,
    route: context.routePath,
    path: request.path,
    method: request.method,
    userId: user.id,
    userRole: user.role,
    userAgent: header("user-agent"),
  });
}
