-- Role model v2 and row-level security hardening.
--
-- Roles
--   director    head of the academy: everything an admin can do (private.has_role treats director as admin)
--   admin       office head: everything, including staff accounts
--   manager     admissions, classes, timetable
--   accountant  payments and expenses
--   teacher     their own classes and students
--   engineer    the technical console only (errors, audit metadata, accounts, database health), no business data.
--               Only accounts listed in private.engineer_accounts can hold it, and only a migration or a script adds them.
--   student, parent  the student portal. They read through portal_* functions, never the business tables directly.
--
-- Role changes happen in public.profiles under the acting user's own session, so the guard trigger below can see who made
-- them. auth.users.raw_app_meta_data.role is only a mirror the proxy uses for routing; after an account's first
-- activation it no longer changes the profile.

-- ---------------------------------------------------------------------------
-- Engineer allowlist
-- ---------------------------------------------------------------------------
create table private.engineer_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  granted_at timestamptz not null default now(),
  note text
);
revoke all on private.engineer_accounts from public, anon, authenticated;
alter table private.engineer_accounts enable row level security;

-- ---------------------------------------------------------------------------
-- Helpers (SECURITY DEFINER, private schema, search_path = '', answer only about the calling user or a given id)
-- ---------------------------------------------------------------------------

-- A director passes every check that admits an admin.
create or replace function private.has_role(variadic roles public.app_role[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active
      and (p.role = any (roles) or (p.role = 'director' and 'admin' = any (roles)))
  )
$$;

-- Only an active teacher account acts as a teacher, even if a teacher record was linked to another kind of account.
create or replace function private.my_teacher_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select t.id
  from public.teachers t
  join public.profiles p on p.id = t.profile_id
  where t.profile_id = (select auth.uid()) and p.is_active and p.role = 'teacher'
$$;

-- Academy staff who work with the business data (not the engineer, not portal users).
create function private.is_employee()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_role('admin', 'manager', 'accountant', 'teacher')
$$;

create function private.is_engineer()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p join private.engineer_accounts e on e.user_id = p.id
    where p.id = (select auth.uid()) and p.is_active and p.role = 'engineer'
  )
$$;

create function private.is_employee_profile(p_profile_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_profile_id and p.is_active and p.role in ('director', 'admin', 'manager', 'accountant', 'teacher')
  )
$$;

revoke execute on function private.is_employee(), private.is_engineer(), private.is_employee_profile(uuid) from public, anon;
grant execute on function private.is_employee(), private.is_engineer(), private.is_employee_profile(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- app_metadata.role only bootstraps an account (first activation). Later changes go through public.profiles.
-- ---------------------------------------------------------------------------
create or replace function private.sync_app_role()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.raw_app_meta_data ? 'role' and not coalesce(old.raw_app_meta_data ? 'role', false) then
    update public.profiles
    set role = (new.raw_app_meta_data ->> 'role')::public.app_role, is_active = true
    where id = new.id and not is_active;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Guard on profiles: who may change a role or switch an account on or off.
-- ---------------------------------------------------------------------------
create function private.guard_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  -- In every context, including scripts and the Auth API: the engineer role needs the allowlist.
  if new.role = 'engineer' and not exists (select 1 from private.engineer_accounts e where e.user_id = new.id) then
    raise exception 'The engineer role is reserved' using errcode = '42501';
  end if;

  -- Account bootstrap by Auth, a script or a migration: there is no signed-in user to check.
  if tg_op = 'INSERT' or v_actor is null then
    return new;
  end if;

  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'The account id and email are managed by Auth' using errcode = '42501';
  end if;
  if new.role is not distinct from old.role and new.is_active is not distinct from old.is_active then
    return new;
  end if;
  if new.id = v_actor then
    raise exception 'You cannot change your own role or access' using errcode = '42501';
  end if;
  if not (private.has_role('admin') or private.is_engineer()) then
    raise exception 'Only an administrator can change roles' using errcode = '42501';
  end if;
  if 'engineer' in (old.role, new.role) and not private.is_engineer() then
    raise exception 'Only the engineer can manage the engineer role' using errcode = '42501';
  end if;
  if 'director' in (old.role, new.role) and not (private.current_app_role() = 'director' or private.is_engineer()) then
    raise exception 'Only a director can manage the director role' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function private.guard_profile() from public, anon, authenticated;

create trigger guard_profile
  before insert or update on public.profiles
  for each row execute function private.guard_profile();

drop policy profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()) or (select private.is_engineer()));
drop policy profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.has_role('admin')) or (select private.is_engineer()))
  with check ((select private.has_role('admin')) or (select private.is_engineer()));

-- ---------------------------------------------------------------------------
-- A teacher record can only be linked to a teacher account.
-- ---------------------------------------------------------------------------
create function private.check_teacher_link()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.profile_id is not null then
    if tg_op = 'INSERT' or new.profile_id is distinct from old.profile_id then
      if not exists (select 1 from public.profiles p where p.id = new.profile_id and p.role = 'teacher') then
        raise exception 'Only a teacher account can be linked to a teacher record' using errcode = '23514';
      end if;
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function private.check_teacher_link() from public, anon, authenticated;

create trigger check_teacher_link
  before insert or update of profile_id on public.teachers
  for each row execute function private.check_teacher_link();

-- ---------------------------------------------------------------------------
-- The catalogue and to-do lists are for academy staff only (portal users and the engineer get nothing here).
-- ---------------------------------------------------------------------------
drop policy branches_select on public.branches;
create policy branches_select on public.branches for select to authenticated using ((select private.is_employee()));
drop policy rooms_select on public.rooms;
create policy rooms_select on public.rooms for select to authenticated using ((select private.is_employee()));
drop policy courses_select on public.courses;
create policy courses_select on public.courses for select to authenticated using ((select private.is_employee()));

drop policy tasks_select on public.tasks;
drop policy tasks_insert on public.tasks;
drop policy tasks_update on public.tasks;
drop policy tasks_delete on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using (
    (select private.is_employee())
    and (created_by = (select auth.uid()) or assigned_to = (select auth.uid()) or (select private.has_role('admin')))
  );
create policy tasks_insert on public.tasks for insert to authenticated
  with check (
    (select private.is_employee())
    and created_by = (select auth.uid())
    and (assigned_to is null or private.is_employee_profile(assigned_to))
  );
create policy tasks_update on public.tasks for update to authenticated
  using (
    (select private.is_employee())
    and (created_by = (select auth.uid()) or assigned_to = (select auth.uid()) or (select private.has_role('admin')))
  )
  with check (
    (select private.is_employee())
    and (created_by = (select auth.uid()) or assigned_to = (select auth.uid()) or (select private.has_role('admin')))
    and (assigned_to is null or private.is_employee_profile(assigned_to))
  );
create policy tasks_delete on public.tasks for delete to authenticated
  using ((select private.is_employee()) and (created_by = (select auth.uid()) or (select private.has_role('admin'))));

-- ---------------------------------------------------------------------------
-- Who recorded money is the signed-in user, never a value from the form, and it never changes afterwards.
-- ---------------------------------------------------------------------------
alter table public.payments alter column received_by set default auth.uid();
alter table public.expenses alter column created_by set default auth.uid();

drop policy payments_insert on public.payments;
create policy payments_insert on public.payments for insert to authenticated
  with check ((select private.is_staff()) and received_by = (select auth.uid()));
drop policy expenses_insert on public.expenses;
create policy expenses_insert on public.expenses for insert to authenticated
  with check ((select private.has_role('admin', 'accountant')) and created_by = (select auth.uid()));

create function private.keep_recorded_by()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'payments' then
    new.received_by := old.received_by;
  else
    new.created_by := old.created_by;
  end if;
  new.created_at := old.created_at;
  return new;
end;
$$;

revoke execute on function private.keep_recorded_by() from public, anon, authenticated;

create trigger keep_recorded_by before update on public.payments for each row execute function private.keep_recorded_by();
create trigger keep_recorded_by before update on public.expenses for each row execute function private.keep_recorded_by();

-- ---------------------------------------------------------------------------
-- Attendance can only be marked for students enrolled in that lesson's class.
-- ---------------------------------------------------------------------------
create function private.check_attendance_enrollment()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.class_sessions s join public.enrollments e on e.group_id = s.group_id
    where s.id = new.session_id and e.student_id = new.student_id
  ) then
    raise exception 'The student is not enrolled in this class' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke execute on function private.check_attendance_enrollment() from public, anon, authenticated;

create trigger check_attendance_enrollment
  before insert or update of session_id, student_id on public.attendance
  for each row execute function private.check_attendance_enrollment();

-- ---------------------------------------------------------------------------
-- Rate limits for sign-in, invites and error reports. Only server code (service role) calls it, keyed on a hash of
-- the client's IP and identifier that the server computes, so a user can neither read nor reset anyone's counters.
-- ---------------------------------------------------------------------------
create table private.rate_limits (
  bucket text not null check (bucket in ('sign_in', 'client_error', 'invite', 'password')),
  subject text not null check (length(subject) <= 128),
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, subject, window_start)
);
revoke all on private.rate_limits from public, anon, authenticated;
alter table private.rate_limits enable row level security;

create function public.rate_limit_hit(p_bucket text, p_subject text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_start timestamptz;
  v_hits integer;
begin
  if p_max < 1 or p_window_seconds not between 1 and 86400 then
    raise exception 'Invalid rate limit' using errcode = '22023';
  end if;
  v_start := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into private.rate_limits as r (bucket, subject, window_start, hits)
  values (p_bucket, p_subject, v_start, 1)
  on conflict (bucket, subject, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;
  -- Opportunistic cleanup keeps the table tiny without a scheduler.
  if random() < 0.02 then
    delete from private.rate_limits where window_start < now() - interval '2 days';
  end if;
  return v_hits <= p_max;
end;
$$;

revoke execute on function public.rate_limit_hit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, text, integer, integer) to service_role;

-- ---------------------------------------------------------------------------
-- Data API privileges: anon gets nothing, and new functions are no longer executable by everyone by default.
-- Every new function must be granted explicitly to the roles that need it.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon;

alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from public, anon;
alter default privileges in schema private revoke execute on functions from public, anon;
