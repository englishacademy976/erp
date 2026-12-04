-- The engineer's Backend page: how much the project holds, how fast it grows, and so when the Supabase plan has to go up.
-- Counts and sizes only, never a row's contents.

-- One reading a day. Not in public: only the functions below read it.
create table private.usage_snapshots (
  day date primary key,
  database_bytes bigint not null,
  storage_bytes bigint not null,
  active_users integer not null,
  students integer not null
);

-- What the plan's limits are measured on: every database of the project, stored files, and people who signed in this month.
create function private.current_usage()
returns table (database_bytes bigint, storage_bytes bigint, active_users integer, students integer)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_storage bigint := 0;
begin
  if to_regclass('storage.objects') is not null then
    execute $q$select coalesce(sum((o.metadata ->> 'size')::bigint), 0) from storage.objects o$q$ into v_storage;
  end if;
  return query
  select (select sum(pg_catalog.pg_database_size(d.oid))::bigint from pg_catalog.pg_database d),
         v_storage,
         (select count(*)::integer from auth.users u where u.last_sign_in_at > now() - interval '30 days'),
         (select count(*)::integer from public.students);
end;
$$;

create function private.record_usage()
returns void
language sql volatile security definer set search_path = ''
as $$
  insert into private.usage_snapshots (day, database_bytes, storage_bytes, active_users, students)
  select (now() at time zone 'Asia/Ulaanbaatar')::date, u.database_bytes, u.storage_bytes, u.active_users, u.students from private.current_usage() u
  on conflict (day) do update
    set database_bytes = excluded.database_bytes, storage_bytes = excluded.storage_bytes,
        active_users = excluded.active_users, students = excluded.students
$$;
revoke execute on function private.current_usage(), private.record_usage() from public, anon, authenticated;

select private.record_usage();
do $do$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('record-usage', '50 15 * * *', 'select private.record_usage()'); -- 23:50 in Ulaanbaatar
  end if;
end;
$do$;

-- ---------------------------------------------------------------------------
-- For the engineer
-- ---------------------------------------------------------------------------
create function public.system_usage()
returns table (
  database_bytes bigint,
  storage_bytes bigint,
  active_users integer,
  connections integer,
  max_connections integer,
  cache_bytes bigint, -- grows with the server's size, which tells the plans apart
  students integer,
  teachers integer,
  classes integer,
  lessons integer,
  attendance integer,
  homework integer,
  payments integer,
  words integer
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select u.database_bytes, u.storage_bytes, u.active_users,
         (select count(*)::integer from pg_catalog.pg_stat_activity),
         pg_catalog.current_setting('max_connections')::integer,
         pg_catalog.pg_size_bytes(pg_catalog.current_setting('effective_cache_size')),
         u.students,
         (select count(*)::integer from public.teachers t where t.is_active),
         (select count(*)::integer from public.groups g where g.status in ('planned', 'active')),
         (select count(*)::integer from public.class_sessions),
         (select count(*)::integer from public.attendance),
         (select count(*)::integer from public.homework),
         (select count(*)::integer from public.payments),
         (select count(*)::integer from public.vocab_words)
  from private.current_usage() u;
end;
$$;

create function public.system_usage_history(p_days integer default 90)
returns table (day date, database_bytes bigint, storage_bytes bigint, active_users integer, students integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select s.day, s.database_bytes, s.storage_bytes, s.active_users, s.students
  from private.usage_snapshots s
  where s.day > (now() at time zone 'Asia/Ulaanbaatar')::date - least(greatest(p_days, 1), 400)
  order by s.day;
end;
$$;

-- Which table refers to which, for the map of the database.
create function public.system_links()
returns table (from_table text, to_table text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query
  select distinct a.relname::text, b.relname::text
  from pg_catalog.pg_constraint c
  join pg_catalog.pg_class a on a.oid = c.conrelid
  join pg_catalog.pg_class b on b.oid = c.confrelid
  where c.contype = 'f' and a.relnamespace = 'public'::regnamespace and b.relnamespace = 'public'::regnamespace and a.oid <> b.oid;
end;
$$;

-- Rows as they are now: the planner's estimate only moves when a table is analysed, and kept counting rows long deleted.
create or replace function public.system_tables()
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
    pg_catalog.pg_stat_get_live_tuples(c.oid),
    pg_catalog.pg_total_relation_size(c.oid)
  from pg_catalog.pg_class c
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
  order by pg_catalog.pg_total_relation_size(c.oid) desc;
end;
$$;

revoke execute on function public.system_usage(), public.system_usage_history(integer), public.system_links() from public, anon;
grant execute on function public.system_usage(), public.system_usage_history(integer), public.system_links() to authenticated;
