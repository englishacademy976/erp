-- The engineer's technical console (/system): health, accounts, audit metadata, database structure and slow queries.
--
-- Each function is SECURITY DEFINER because it reads catalogs or the auth schema that no API role can read, so each one
-- starts by refusing everyone except the allowlisted engineer. They return explicit columns only: no business values
-- (no amounts, no student details, no audit values), and never password hashes, tokens or sessions.

create function private.assert_engineer()
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.is_engineer() then
    raise exception 'Only the engineer may use the technical console' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function private.assert_engineer() from public, anon;
grant execute on function private.assert_engineer() to authenticated, service_role;

-- One row of headline numbers for the overview.
create function public.system_overview()
returns table (
  errors_24h integer,
  errors_7d integer,
  error_groups_24h integer,
  affected_users_24h integer,
  csp_reports_24h integer,
  accounts_active integer,
  accounts_total integer,
  signins_24h integer,
  banned_accounts integer,
  temporary_passwords integer,
  demo_logins_active integer,
  audit_events_24h integer,
  tables_without_rls integer,
  database_bytes bigint
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select
    (select count(*)::integer from public.app_errors e where e.occurred_at > now() - interval '24 hours' and e.kind <> 'csp'),
    (select count(*)::integer from public.app_errors e where e.occurred_at > now() - interval '7 days' and e.kind <> 'csp'),
    (select count(distinct e.fingerprint)::integer from public.app_errors e where e.occurred_at > now() - interval '24 hours' and e.kind <> 'csp'),
    (select count(distinct e.user_id)::integer from public.app_errors e where e.occurred_at > now() - interval '24 hours'),
    (select count(*)::integer from public.app_errors e where e.occurred_at > now() - interval '24 hours' and e.kind = 'csp'),
    (select count(*)::integer from public.profiles p where p.is_active),
    (select count(*)::integer from public.profiles p),
    (select count(*)::integer from auth.users u where u.last_sign_in_at > now() - interval '24 hours'),
    (select count(*)::integer from auth.users u where u.banned_until > now()),
    (select count(*)::integer from auth.users u where u.raw_app_meta_data ->> 'must_change_password' = 'true'),
    (select count(*)::integer from auth.users u where u.email like '%@example.com' and (u.banned_until is null or u.banned_until < now())),
    (select count(*)::integer from public.audit_log a where a.at > now() - interval '24 hours'),
    (select count(*)::integer from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity),
    pg_catalog.pg_database_size(pg_catalog.current_database());
end;
$$;

-- Errors per day, for the overview chart.
create function public.system_error_timeline(p_days integer default 14)
returns table (day date, errors integer, users integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select d::date, count(e.id)::integer, count(distinct e.user_id)::integer
  from generate_series((now() at time zone 'Asia/Ulaanbaatar')::date - (least(greatest(p_days, 1), 90) - 1), (now() at time zone 'Asia/Ulaanbaatar')::date, interval '1 day') d
  left join public.app_errors e on (e.occurred_at at time zone 'Asia/Ulaanbaatar')::date = d::date and e.kind <> 'csp'
  group by d
  order by d;
end;
$$;

-- Every account with what the console needs to manage access. No password hashes, tokens or sessions.
create function public.system_accounts()
returns table (
  id uuid,
  email text,
  full_name text,
  role public.app_role,
  is_active boolean,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  banned boolean,
  temporary_password boolean,
  providers text[],
  engineer_allowlisted boolean
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select
    p.id,
    p.email,
    p.full_name,
    p.role,
    p.is_active,
    p.created_at,
    u.last_sign_in_at,
    coalesce(u.banned_until > now(), false),
    coalesce(u.raw_app_meta_data ->> 'must_change_password' = 'true', false),
    coalesce((select array_agg(distinct i.provider order by i.provider) from auth.identities i where i.user_id = p.id), '{}'::text[]),
    exists (select 1 from private.engineer_accounts ea where ea.user_id = p.id)
  from public.profiles p
  left join auth.users u on u.id = p.id
  order by p.role, p.full_name;
end;
$$;

-- Audit metadata only: who, when, what kind of change, which row and which fields. The values stay with the director.
create function public.system_audit(p_limit integer default 100, p_before bigint default null, p_table text default null)
returns table (
  id bigint,
  at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_role public.app_role,
  action text,
  event text,
  table_name text,
  row_id text,
  fields text[]
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select
    a.id,
    a.at,
    a.actor_id,
    p.full_name,
    a.actor_role,
    a.action,
    a.changes ->> 'event',
    a.table_name,
    a.row_id,
    coalesce((select array_agg(k order by k) from jsonb_object_keys(a.changes) k where k <> 'event'), '{}'::text[])
  from public.audit_log a
  left join public.profiles p on p.id = a.actor_id
  where (p_before is null or a.id < p_before)
    and (p_table is null or a.table_name = p_table)
  order by a.id desc
  limit least(greatest(p_limit, 1), 500);
end;
$$;

-- Tables in the exposed schema: RLS switched on, how many policies, size.
create function public.system_tables()
returns table (table_name text, rls_enabled boolean, policies integer, estimated_rows bigint, total_bytes bigint)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select
    c.relname::text,
    c.relrowsecurity,
    (select count(*)::integer from pg_catalog.pg_policy pol where pol.polrelid = c.oid),
    greatest(c.reltuples, 0)::bigint,
    pg_catalog.pg_total_relation_size(c.oid)
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
  order by pg_catalog.pg_total_relation_size(c.oid) desc;
end;
$$;

-- The slowest statements by mean time (pg_stat_statements, when the extension is installed). Only data statements:
-- utility commands such as ALTER ROLE can carry secrets in their text.
create function public.system_slow_queries(p_limit integer default 15)
returns table (query text, calls bigint, mean_ms numeric, total_ms numeric, row_count bigint)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_view regclass := coalesce(to_regclass('extensions.pg_stat_statements'), to_regclass('public.pg_stat_statements'));
begin
  perform private.assert_engineer();
  if v_view is null then
    return;
  end if;
  return query execute format(
    $q$
      select left(regexp_replace(s.query, '\s+', ' ', 'g'), 300), s.calls::bigint,
             round(s.mean_exec_time::numeric, 1), round(s.total_exec_time::numeric, 0), s.rows::bigint
      from %s s
      where s.query ~* '^\s*(with|select|insert|update|delete)\s' and s.query !~* '(pg_stat_statements|pg_catalog\.)'
      order by s.mean_exec_time desc
      limit %s
    $q$,
    v_view,
    least(greatest(p_limit, 1), 50)
  );
end;
$$;

create function public.system_migrations()
returns table (version text, name text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query select m.version, m.name from supabase_migrations.schema_migrations m order by m.version desc;
end;
$$;

-- Ends every session of an account (it must sign in again). Access tokens already issued expire within the hour.
create function public.system_revoke_sessions(p_user uuid)
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  perform private.assert_engineer();
  if p_user = (select auth.uid()) then
    raise exception 'Use sign out to end your own sessions' using errcode = '22023';
  end if;
  delete from auth.sessions s where s.user_id = p_user;
  get diagnostics v_count = row_count;
  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id, changes)
  values ((select auth.uid()), 'engineer', 'event', 'auth.sessions', p_user::text, jsonb_build_object('event', 'sessions_revoked', 'count', v_count));
  return v_count;
end;
$$;

revoke execute on function
  public.system_overview(),
  public.system_error_timeline(integer),
  public.system_accounts(),
  public.system_audit(integer, bigint, text),
  public.system_tables(),
  public.system_slow_queries(integer),
  public.system_migrations(),
  public.system_revoke_sessions(uuid)
from public, anon;

grant execute on function
  public.system_overview(),
  public.system_error_timeline(integer),
  public.system_accounts(),
  public.system_audit(integer, bigint, text),
  public.system_tables(),
  public.system_slow_queries(integer),
  public.system_migrations(),
  public.system_revoke_sessions(uuid)
to authenticated;
