import "server-only";
import { createClient } from "@eam/server/supabase";
import { cache } from "react";
import { must } from "./util";

// Loaders for the engineer's technical console. The system_* functions refuse anyone but the allowlisted engineer, and
// app_errors / app_error_groups are readable by the engineer only, so these return nothing useful to anyone else.

export const getSystemOverview = cache(async () => {
  const supabase = await createClient();
  const [overview] = await Promise.all([supabase.rpc("system_overview").single()]);
  return must(overview);
});

export async function getErrorTimeline(days = 14) {
  const supabase = await createClient();
  return must(await supabase.rpc("system_error_timeline", { p_days: days }));
}

export async function getErrorGroups({ days, app, kind, limit = 100 }: { days: number; app?: string; kind?: string; limit?: number }) {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  let query = supabase.from("app_error_groups").select("*").gte("last_seen", since).order("last_seen", { ascending: false }).limit(limit);
  if (app) query = query.eq("app", app);
  if (kind) query = query.eq("kind", kind);
  else query = query.neq("kind", "csp");
  return must(await query);
}

/** One error: its latest occurrences with who hit them (name, email, role from profiles, which the engineer can read). */
export async function getErrorDetail(fingerprint: string) {
  const supabase = await createClient();
  const events = must(await supabase.from("app_errors").select("*").eq("fingerprint", fingerprint).order("occurred_at", { ascending: false }).limit(50));
  const userIds = [...new Set(events.map((e) => e.user_id).filter((id): id is string => Boolean(id)))];
  const people = userIds.length ? must(await supabase.from("profiles").select("id, full_name, email, role").in("id", userIds)) : [];
  return { events, people: new Map(people.map((p) => [p.id, p])) };
}

export async function getAuditTrail({ before, table }: { before?: number; table?: string }) {
  const supabase = await createClient();
  return must(await supabase.rpc("system_audit", { p_limit: 100, p_before: before, p_table: table }));
}

/** Every account, and the teacher records (names only) an account can be joined to. */
export const getAccounts = cache(async () => {
  const supabase = await createClient();
  const [accounts, teachers] = await Promise.all([supabase.rpc("system_accounts"), supabase.rpc("system_teachers")]);
  return { accounts: must(accounts), teachers: must(teachers) };
});

/** What the project uses, and a reading a day since 2026-12-04. */
export const getUsage = cache(async () => {
  const supabase = await createClient();
  const [usage, history] = await Promise.all([supabase.rpc("system_usage").single(), supabase.rpc("system_usage_history", { p_days: 90 })]);
  return { usage: must(usage), history: must(history) };
});

/** Every table with its size, and which refers to which. */
export async function getDataMap() {
  const supabase = await createClient();
  const [tables, links] = await Promise.all([supabase.rpc("system_tables"), supabase.rpc("system_links")]);
  return { tables: must(tables), links: must(links) };
}

export async function getDatabaseHealth() {
  const supabase = await createClient();
  const [tables, slow, migrations] = await Promise.all([
    supabase.rpc("system_tables"),
    supabase.rpc("system_slow_queries", { p_limit: 15 }),
    supabase.rpc("system_migrations"),
  ]);
  return { tables: must(tables), slow: must(slow), migrations: must(migrations) };
}
