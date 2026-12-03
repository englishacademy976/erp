-- Error log for the engineer's console: server render, action and route errors (instrumentation.ts onRequestError),
-- browser errors reported by the apps, database errors returned to forms, and CSP violation reports.
--
-- Only server code writes here, with the service role, after stripping query strings, cookies, tokens, emails and phone
-- numbers (packages/server/src/errors.ts). Only the engineer reads it. Rows older than 90 days are pruned.

create table public.app_errors (
  id bigint generated always as identity primary key,
  occurred_at timestamptz not null default now(),
  app text not null check (app in ('web', 'portal')),
  kind text not null check (kind in ('render', 'action', 'route', 'proxy', 'client', 'database', 'csp')),
  route text check (length(route) <= 300),
  path text check (length(path) <= 300),
  method text check (length(method) <= 10),
  message text not null check (length(message) <= 2000),
  digest text check (length(digest) <= 100),
  stack text check (length(stack) <= 8000),
  fingerprint text not null check (length(fingerprint) <= 64),
  user_id uuid,
  user_role public.app_role,
  user_agent text check (length(user_agent) <= 300),
  release text check (length(release) <= 40)
);

create index app_errors_occurred_idx on public.app_errors (occurred_at desc);
create index app_errors_fingerprint_idx on public.app_errors (fingerprint, occurred_at desc);
create index app_errors_user_idx on public.app_errors (user_id, occurred_at desc) where user_id is not null;

grant select on public.app_errors to authenticated;
grant select, insert, delete on public.app_errors to service_role;
alter table public.app_errors enable row level security;
create policy app_errors_select on public.app_errors for select to authenticated using ((select private.is_engineer()));

-- One row per distinct error, newest first in the console. RLS on app_errors applies (security_invoker).
create view public.app_error_groups with (security_invoker = true) as
select
  e.fingerprint,
  (array_agg(e.app order by e.occurred_at desc))[1] as app,
  (array_agg(e.kind order by e.occurred_at desc))[1] as kind,
  (array_agg(e.route order by e.occurred_at desc))[1] as route,
  (array_agg(e.message order by e.occurred_at desc))[1] as message,
  count(*)::integer as occurrences,
  count(distinct e.user_id)::integer as users,
  min(e.occurred_at) as first_seen,
  max(e.occurred_at) as last_seen
from public.app_errors e
group by e.fingerprint;

grant select on public.app_error_groups to authenticated;

-- Retention without a scheduler: an occasional insert also prunes old rows of both logs.
create function private.prune_logs()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if random() < 0.01 then
    delete from public.app_errors where occurred_at < now() - interval '90 days';
    delete from public.audit_log where at < now() - interval '2 years';
  end if;
  return null;
end;
$$;

revoke execute on function private.prune_logs() from public, anon, authenticated;

create trigger prune_logs after insert on public.app_errors for each statement execute function private.prune_logs();
