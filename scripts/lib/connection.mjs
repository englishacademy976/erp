// Two ways to reach the database, chosen from apps/dotood/.env.local:
//   SUPABASE_ACCESS_TOKEN  Supabase Management API (a personal access token, ideally scoped to this project). No DB password needed.
//   DATABASE_URL           a direct Postgres connection (Supabase session pooler).
// Both expose the same small interface, so migrations, seed and type generation do not care which one is used.
import postgres from "postgres";

const API = "https://api.supabase.com/v1";

/** The project ref from NEXT_PUBLIC_SUPABASE_URL (https://<ref>.supabase.co). */
export function projectRef() {
  const match = /^https:\/\/([a-z0-9]+)\.supabase\.(co|in)/.exec(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  return match?.[1] ?? null;
}

/** A Management API client for this project, or null when there is no token. */
export function managementApi() {
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const ref = projectRef();
  if (!token || !ref) return null;

  async function call(method, path, body) {
    const response = await fetch(`${API}/projects/${ref}${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    if (!response.ok) {
      const hint =
        response.status === 401 ? " (the access token is wrong or expired)" : response.status === 403 ? " (the token lacks a permission this step needs)" : "";
      throw new Error(`Supabase API ${method} ${path} → ${response.status}${hint}: ${text.slice(0, 400)}`);
    }
    return text ? JSON.parse(text) : null;
  }

  return {
    ref,
    call,
    project: () => call("GET", ""),
    apiKeys: () => call("GET", "/api-keys?reveal=true"),
    updateAuthConfig: (config) => call("PATCH", "/config/auth", config),
    /** Runs one or more statements. Several statements in one string run as one implicit transaction. */
    query: (sql) => call("POST", "/database/query", { query: sql }),
  };
}

/** A SQL literal for a JS value, for the Management API path which takes plain SQL text. */
export function literal(value) {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number" || typeof value === "bigint") return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return `'${String(value).replaceAll("'", "''")}'`;
}

/** Substitutes $1, $2… with literals, leaving $$-quoted text alone. Only for our own queries, never for user input. */
export const inlineParams = (sql, params = []) => sql.replace(/(?<!\$)\$(\d+)\b/g, (_, n) => literal(params[Number(n) - 1]));

export async function openDatabase() {
  const url = process.env.DATABASE_URL;
  if (url) {
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const sql = postgres(url, { max: 1, prepare: false, ssl: local ? false : "require", onnotice: () => {} });
    return {
      kind: "DATABASE_URL",
      query: (text, params = []) => sql.unsafe(text, params),
      /** Runs a script as one transaction. */
      script: (text) => sql.begin((tx) => tx.unsafe(text)),
      close: () => sql.end(),
    };
  }

  const api = managementApi();
  if (api) {
    return {
      kind: "Management API",
      query: (text, params = []) => api.query(inlineParams(text, params)),
      // A multi-statement string without BEGIN/COMMIT runs as a single implicit transaction.
      script: (text) => api.query(text),
      close: async () => {},
    };
  }

  throw new Error("No database access. Add SUPABASE_ACCESS_TOKEN (https://supabase.com/dashboard/account/tokens) or DATABASE_URL to apps/dotood/.env.local.");
}
