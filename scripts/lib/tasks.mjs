// Database tasks shared by scripts/db.mjs and scripts/setup.mjs. Each takes a connection from openDatabase().
import { randomBytes } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { setEnv } from "./env.mjs";
import { generateTypes } from "./gen-types.mjs";
import { listMigrations, SEED_FILE, TYPES_FILE } from "./migrations.mjs";
import { literal } from "./connection.mjs";

/** Applies migrations that are not recorded in supabase_migrations.schema_migrations (the Supabase CLI's table). */
export async function pushMigrations(db) {
  await db.script(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
  `);
  const applied = new Set((await db.query("select version from supabase_migrations.schema_migrations")).map((r) => r.version));
  let count = 0;
  for (const m of await listMigrations()) {
    if (applied.has(m.version)) {
      console.log(`  skip     ${m.file}`);
      continue;
    }
    const tag = `$eam_${m.version}$`;
    if (m.sql.includes(tag)) throw new Error(`${m.file} contains ${tag}; rename the quote tag in tasks.mjs`);
    // The migration and its bookkeeping row run in one transaction: both land or neither does.
    await db.script(
      `${m.sql.trimEnd().replace(/;?$/, ";")}\n` +
        `insert into supabase_migrations.schema_migrations (version, name, statements) values (${literal(m.version)}, ${literal(m.name)}, array[${tag}${m.sql}${tag}]);`,
    );
    console.log(`  applied  ${m.file}`);
    count++;
  }
  // PostgREST caches the schema; reload it so new tables and functions are reachable straight away.
  await db.query("notify pgrst, 'reload schema'");
  return count;
}

export async function writeTypes(db) {
  await writeFile(TYPES_FILE, await generateTypes(db.query));
  return TYPES_FILE;
}

/** Loads supabase/seed.sql unless the catalogue already has courses. Returns false when skipped. */
export async function loadSeed(db) {
  const [{ n }] = await db.query("select count(*)::int as n from public.courses");
  if (Number(n) > 0) return false;
  await db.script(await readFile(SEED_FILE, "utf8"));
  return true;
}

export const DEMO_USERS = [
  { email: "admin@example.com", full_name: "Демо Захирал", role: "admin" },
  { email: "manager@example.com", full_name: "Демо Менежер", role: "manager" },
  { email: "accountant@example.com", full_name: "Демо Нягтлан", role: "accountant" },
  { email: "teacher@example.com", full_name: "Б. Анужин", role: "teacher", teacher: "Б. Анужин" },
];

/**
 * One login per role. The password is SEED_PASSWORD from .env.local, or a new random one saved there.
 * Existing users are left alone.
 */
export async function createDemoUsers(db, { url, secretKey }) {
  let password = process.env.SEED_PASSWORD;
  if (!password) {
    password = randomBytes(12).toString("base64url");
    await setEnv("SEED_PASSWORD", password, "Password of the demo logins created by the seed (admin@example.com and others)");
  }
  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const results = [];
  for (const u of DEMO_USERS) {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: u.full_name },
      app_metadata: { role: u.role },
    });
    if (error) {
      results.push(`${u.email}: ${error.code === "email_exists" ? "already exists" : error.message}`);
      continue;
    }
    if (u.teacher) await db.query("update public.teachers set profile_id = $1 where full_name = $2", [data.user.id, u.teacher]);
    results.push(`${u.email}: created (${u.role})`);
  }
  return results;
}

/**
 * The academy's real admin login (ERP_ADMIN_EMAIL). It gets a random temporary password, saved as ERP_ADMIN_TEMP_PASSWORD in
 * apps/web/.env.local; the owner signs in once with it and sets their own password on the "Миний бүртгэл" page.
 * An existing account is never touched, so re-running setup cannot reset a password the owner already chose.
 */
export async function createAdminAccount({ url, secretKey, email }) {
  const admin = createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const password = randomBytes(12).toString("base64url");
  const { error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: "Академийн админ" },
    app_metadata: { role: "admin" },
  });
  if (error) return `${email}: ${error.code === "email_exists" ? "already exists, password left unchanged" : error.message}`;
  await setEnv("ERP_ADMIN_TEMP_PASSWORD", password, `Temporary password for ${email}. Sign in once and change it on /account, then delete this line.`);
  return `${email}: created (admin), temporary password saved as ERP_ADMIN_TEMP_PASSWORD in apps/web/.env.local`;
}

/** Picks the secret and publishable keys out of GET /api-keys?reveal=true, falling back to the legacy JWT keys. */
export function pickKeys(keys) {
  const list = Array.isArray(keys) ? keys : [];
  const secret =
    list.find((k) => k.type === "secret" && k.api_key)?.api_key ??
    list.find((k) => k.api_key?.startsWith("sb_secret_"))?.api_key ??
    list.find((k) => k.name === "service_role" && k.api_key)?.api_key;
  const publishable =
    list.find((k) => k.type === "publishable" && k.api_key)?.api_key ??
    list.find((k) => k.api_key?.startsWith("sb_publishable_"))?.api_key ??
    list.find((k) => k.name === "anon" && k.api_key)?.api_key;
  return { secret, publishable };
}
