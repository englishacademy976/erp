import { PGlite } from "@electric-sql/pglite";

// Small stand-ins for Supabase's roles and auth schema, so the migrations run in a Postgres without Supabase.
const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}',
    raw_app_meta_data jsonb not null default '{}',
    created_at timestamptz not null default now(),
    last_sign_in_at timestamptz,
    email_confirmed_at timestamptz,
    invited_at timestamptz,
    banned_until timestamptz
  );
  create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null, provider text not null);
  create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null, created_at timestamptz default now());
  create table auth.refresh_tokens (id bigserial primary key, user_id text, session_id uuid, revoked boolean default false);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  create function auth.jwt() returns jsonb language sql stable as $$
    select jsonb_build_object('sub', auth.uid())
  $$;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated, service_role;
`;

/** An empty in-memory Postgres the migrations can run in, with the same interface as openDatabase() in connection.mjs. */
export async function openLocalDatabase() {
  const db = new PGlite();
  await db.exec(SUPABASE_STUBS);
  const query = async (sql, params) => (await db.query(sql, params)).rows;
  return { kind: "PGlite", db, query, script: (sql) => db.exec(sql), close: () => db.close() };
}
