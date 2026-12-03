-- Audit trail: who changed what, and when, on accounts, money, students, classes and the catalogue.
--
-- Rows are written only by triggers (SECURITY DEFINER) and by public.log_audit_event, which only the service role can
-- call (server code uses it for Auth admin actions such as creating an account or issuing a sign-in link, passing the
-- acting user explicitly). Nobody can edit or delete audit rows through the API.
--
-- The director reads the full log. The engineer only sees metadata (who, what, which row, which fields) through a
-- system function, never the values, so salaries and student details stay out of the technical console.

create table public.audit_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor_id uuid,
  actor_role public.app_role,
  action text not null check (action in ('insert', 'update', 'delete', 'event')),
  table_name text not null,
  row_id text,
  changes jsonb not null default '{}'::jsonb
);

create index audit_log_at_idx on public.audit_log (at desc);
create index audit_log_actor_idx on public.audit_log (actor_id, at desc);
create index audit_log_row_idx on public.audit_log (table_name, row_id, at desc);

grant select on public.audit_log to authenticated, service_role;
alter table public.audit_log enable row level security;
create policy audit_log_select on public.audit_log for select to authenticated
  using ((select private.current_app_role()) = 'director');

-- One generic trigger. Trigger arguments name columns that must never be copied into the log.
-- Bulk loads (supabase/seed.sql) switch it off for their own transaction with set_config('eam.audit', 'off', true).
create function private.audit_row()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_hidden text[] := coalesce(tg_argv::text[], '{}');
  v_old jsonb;
  v_new jsonb;
  v_changes jsonb;
begin
  if current_setting('eam.audit', true) = 'off' then
    return coalesce(new, old);
  end if;
  if tg_op <> 'INSERT' then v_old := to_jsonb(old) - v_hidden; end if;
  if tg_op <> 'DELETE' then v_new := to_jsonb(new) - v_hidden; end if;

  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(n.key, jsonb_build_object('old', v_old -> n.key, 'new', n.value)), '{}'::jsonb)
    into v_changes
    from jsonb_each(v_new) n
    where n.value is distinct from v_old -> n.key;
    if v_changes = '{}'::jsonb then
      return new;
    end if;
  else
    v_changes := coalesce(v_new, v_old);
  end if;

  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id, changes)
  values ((select auth.uid()), private.current_app_role(), lower(tg_op), tg_table_name, coalesce(v_new, v_old) ->> 'id', v_changes);
  return coalesce(new, old);
end;
$$;

revoke execute on function private.audit_row() from public, anon, authenticated;

create trigger audit_row after insert or update or delete on public.profiles for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.payments for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.expenses for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.enrollments for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.students for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.teachers for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.groups for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.courses for each row execute function private.audit_row();
create trigger audit_row after insert or update or delete on public.branches for each row execute function private.audit_row();

-- For actions that happen outside the database's view (the Auth admin API): server code records them with the actor.
create function public.log_audit_event(p_actor uuid, p_event text, p_table text, p_row_id text, p_details jsonb default '{}'::jsonb)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id, changes)
  select p_actor, p.role, 'event', left(p_table, 64), left(p_row_id, 64), jsonb_build_object('event', left(p_event, 64)) || coalesce(p_details, '{}'::jsonb)
  from (select 1) one
  left join public.profiles p on p.id = p_actor;
end;
$$;

revoke execute on function public.log_audit_event(uuid, text, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.log_audit_event(uuid, text, text, text, jsonb) to service_role;
