// Database tasks shared by scripts/db.mjs and scripts/setup.mjs. Each takes a connection from openDatabase().
import { randomBytes } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { setEnv } from "./env.mjs";
import { generateTypes } from "./gen-types.mjs";
import { listMigrations, ROOT, SEED_FILE, SEED_LEARNING_FILE, TYPES_FILE } from "./migrations.mjs";
import { literal } from "./connection.mjs";

const adminClient = ({ url, secretKey }) => createClient(url, secretKey, { auth: { autoRefreshToken: false, persistSession: false } });

/** Migrations not applied yet (used to decide whether a backup is needed before pushing). */
export async function pendingMigrations(db) {
  const exists = await db.query("select to_regclass('supabase_migrations.schema_migrations') is not null as ok");
  const applied = exists[0]?.ok ? new Set((await db.query("select version from supabase_migrations.schema_migrations")).map((r) => r.version)) : new Set();
  return (await listMigrations()).filter((m) => !applied.has(m.version));
}

/**
 * A JSON copy of every table in public, written to backups/<timestamp>/ (git-ignored). The Free plan has no point-in-time
 * recovery, so `db:push` takes one before applying migrations. Restore by hand if a migration ever goes wrong.
 */
export async function backupTables(db) {
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = join(ROOT, "backups", stamp);
  await mkdir(dir, { recursive: true });
  const tables = await db.query(
    "select table_name as name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name",
  );
  for (const { name } of tables) {
    const [row] = await db.query(`select coalesce(json_agg(t), '[]'::json) as rows from public.${name} t`);
    await writeFile(join(dir, `${name}.json`), JSON.stringify(row.rows));
  }
  return { dir, tables: tables.length };
}

/**
 * Gives the engineer role to one account (the technical console). Only this script can do it: the role also needs a row in
 * private.engineer_accounts, which no app screen can write. A new account gets a random temporary password, saved as
 * ERP_ENGINEER_TEMP_PASSWORD in apps/dotood/.env.local, and must choose its own password on first sign-in.
 */
export async function grantEngineer(db, { url, secretKey, email }) {
  const admin = adminClient({ url, secretKey });
  let [user] = await db.query("select id from auth.users where lower(email) = lower($1)", [email]);
  let created = false;
  if (!user) {
    const password = randomBytes(15).toString("base64url");
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Инженер" },
      app_metadata: { must_change_password: true },
    });
    if (error) throw new Error(`Could not create ${email}: ${error.message}`);
    user = { id: data.user.id };
    created = true;
    await setEnv("ERP_ENGINEER_TEMP_PASSWORD", password, `Temporary password for ${email}. Sign in once, choose your own password, then delete this line.`);
  }
  await db.query("insert into private.engineer_accounts (user_id, note) values ($1, 'granted by scripts/db.mjs') on conflict do nothing", [user.id]);
  await db.query("update public.profiles set role = 'engineer', is_active = true where id = $1", [user.id]);
  const { error } = await admin.auth.admin.updateUserById(user.id, {
    app_metadata: created ? { role: "engineer", must_change_password: true } : { role: "engineer" },
    ban_duration: "none",
  });
  if (error) throw new Error(`Role saved, but the token mirror failed: ${error.message}`);
  await db.query("select public.log_audit_event(null, 'engineer_granted', 'profiles', $1, '{}'::jsonb)", [user.id]);
  return created ? `${email}: created as engineer, temporary password saved as ERP_ENGINEER_TEMP_PASSWORD` : `${email}: engineer role granted`;
}

/**
 * Turns the shared-password demo logins (admin@example.com and the others) on or off. Keep them off in production once real
 * people use the system: everyone who has seen SEED_PASSWORD could otherwise sign in.
 */
export async function setDemoLogins({ url, secretKey, enabled }) {
  const admin = adminClient({ url, secretKey });
  const results = [];
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw new Error(error.message);
  for (const demo of DEMO_USERS) {
    const user = data.users.find((u) => u.email?.toLowerCase() === demo.email);
    if (!user) continue;
    const { error: banError } = await admin.auth.admin.updateUserById(user.id, { ban_duration: enabled ? "none" : "876000h" });
    results.push(`${demo.email}: ${banError ? banError.message : enabled ? "enabled" : "disabled"}`);
  }
  return results;
}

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
    const bookkeeping =
      "insert into supabase_migrations.schema_migrations (version, name, statements) " +
      `values (${literal(m.version)}, ${literal(m.name)}, array[${tag}${m.sql}${tag}]);`;
    await db.script(`${m.sql.trimEnd().replace(/;?$/, ";")}\n${bookkeeping}`);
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
  // Demo rows are not edits anyone made: keep them out of the audit log, and give XP in one set-based pass at the end
  // instead of row by row (both settings only last for this transaction).
  const xp = await db.query("select to_regprocedure('private.backfill_xp()') is not null as ok");
  await db.script(
    `select set_config('eam.audit', 'off', true), set_config('eam.xp', 'off', true);\n${await readFile(SEED_FILE, "utf8")}\n` +
      `${await readFile(SEED_LEARNING_FILE, "utf8")}\n` +
      (xp[0]?.ok ? "select private.backfill_xp();\n" : ""),
  );
  return true;
}

export const DEMO_USERS = [
  { email: "director@example.com", full_name: "Демо Захирал", role: "director" },
  { email: "admin@example.com", full_name: "Демо Админ", role: "admin" },
  { email: "manager@example.com", full_name: "Демо Менежер", role: "manager" },
  { email: "info@example.com", full_name: "Демо Мэдээллийн ажилтан", role: "info" },
  { email: "teacher@example.com", full_name: "Б. Анужин", role: "teacher", teacher: "Б. Анужин" },
  // Portal demo: a student account linked to one active student of the teacher above.
  { email: "student@example.com", full_name: "Демо Сурагч", role: "student", portal: "student" },
];

/** The student the portal demo logins show: one of Б. Анужин's current students with exam results and no portal account yet. */
async function demoPortalStudent(db) {
  const [row] = await db.query(`
    select e.student_id as id
    from public.enrollments e
    join public.groups g on g.id = e.group_id
    join public.teachers t on t.id = g.teacher_id
    join public.students s on s.id = e.student_id
    where t.full_name = 'Б. Анужин' and e.status = 'active' and g.status = 'active' and s.profile_id is null
      and exists (select 1 from public.exam_results r where r.student_id = e.student_id)
    order by s.code
    limit 1`);
  return row?.id ?? null;
}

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
  let portalStudent;
  for (const u of DEMO_USERS) {
    const { data, error } = await admin.auth.admin.createUser({
      email: u.email,
      password,
      email_confirm: true,
      user_metadata: { full_name: u.full_name },
      // Portal demo logins already have a password, so the portal skips its "choose a password" step.
      app_metadata: u.portal ? { role: u.role, password_set: true } : { role: u.role },
    });
    if (error) {
      results.push(`${u.email}: ${error.code === "email_exists" ? "already exists" : error.message}`);
      continue;
    }
    if (u.teacher) await db.query("update public.teachers set profile_id = $1 where full_name = $2", [data.user.id, u.teacher]);
    if (u.portal) {
      portalStudent ??= await demoPortalStudent(db);
      if (portalStudent && u.portal === "student") {
        await db.query("update public.students set profile_id = $1 where id = $2", [data.user.id, portalStudent]);
      }
    }
    results.push(`${u.email}: created (${u.role})`);
  }
  return results;
}

/**
 * The academy's real admin login (ERP_ADMIN_EMAIL). It gets a random temporary password, saved as ERP_ADMIN_TEMP_PASSWORD in
 * apps/dotood/.env.local; the owner signs in once with it and sets their own password on the "Миний бүртгэл" page.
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
  return `${email}: created (admin), temporary password saved as ERP_ADMIN_TEMP_PASSWORD in apps/dotood/.env.local`;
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
