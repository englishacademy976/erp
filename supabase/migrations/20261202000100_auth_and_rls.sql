-- Roles, profile bootstrap, Data API grants and row-level security.
--
-- Access model
--   admin       everything, including user management and deletes
--   manager     day-to-day operations: students, classes, schedule, teachers, admissions, payments
--   accountant  read operations data; record payments and expenses
--   teacher     only their own groups, sessions, students, attendance, exam results, shifts and hours
-- A profile must be active (is_active) to see anything.

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Helpers. SECURITY DEFINER so policies can read profiles/teachers without recursing into their own RLS.
-- They only ever answer questions about the calling user (auth.uid()) and live outside the exposed schema.
-- ---------------------------------------------------------------------------
create function private.current_app_role()
returns public.app_role
language sql stable security definer set search_path = ''
as $$
  select p.role from public.profiles p where p.id = (select auth.uid()) and p.is_active
$$;

create function private.has_role(variadic roles public.app_role[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.is_active and p.role = any (roles)
  )
$$;

create function private.is_staff()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_role('admin', 'manager', 'accountant')
$$;

create function private.my_teacher_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select t.id
  from public.teachers t
  join public.profiles p on p.id = t.profile_id
  where t.profile_id = (select auth.uid()) and p.is_active
$$;

create function private.teaches_group(p_group_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.groups g where g.id = p_group_id and g.teacher_id = private.my_teacher_id())
      or exists (select 1 from public.class_sessions s where s.group_id = p_group_id and s.teacher_id = private.my_teacher_id())
$$;

create function private.teaches_session(p_session_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.class_sessions s
    join public.groups g on g.id = s.group_id
    where s.id = p_session_id and private.my_teacher_id() in (s.teacher_id, g.teacher_id)
  )
$$;

create function private.teaches_student(p_student_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.groups g on g.id = e.group_id
    where e.student_id = p_student_id and g.teacher_id = private.my_teacher_id()
  )
$$;

revoke execute on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Profile bootstrap. The role comes from app_metadata (only the service role can set it), never from
-- user_metadata. Users created without a role start inactive, so an open sign-up page grants nothing.
-- ---------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    coalesce((new.raw_app_meta_data ->> 'role')::public.app_role, 'teacher'),
    new.raw_app_meta_data ? 'role'
  );
  return new;
end;
$$;

revoke execute on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Data API grants. Since 2026-10-30 Supabase no longer exposes new public tables automatically.
-- The ERP is staff-only: anon gets nothing; RLS decides what authenticated users see.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter table public.branches enable row level security;
alter table public.rooms enable row level security;
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.teacher_shifts enable row level security;
alter table public.teacher_work_logs enable row level security;
alter table public.courses enable row level security;
alter table public.groups enable row level security;
alter table public.students enable row level security;
alter table public.enrollments enable row level security;
alter table public.payments enable row level security;
alter table public.expenses enable row level security;
alter table public.class_sessions enable row level security;
alter table public.attendance enable row level security;
alter table public.exam_results enable row level security;
alter table public.leads enable row level security;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- branches: everyone active reads; admin writes
create policy branches_select on public.branches for select to authenticated
  using ((select private.current_app_role()) is not null);
create policy branches_insert on public.branches for insert to authenticated
  with check ((select private.has_role('admin')));
create policy branches_update on public.branches for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));
create policy branches_delete on public.branches for delete to authenticated
  using ((select private.has_role('admin')));

-- rooms: everyone active reads; admin and manager write
create policy rooms_select on public.rooms for select to authenticated
  using ((select private.current_app_role()) is not null);
create policy rooms_insert on public.rooms for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy rooms_update on public.rooms for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy rooms_delete on public.rooms for delete to authenticated
  using ((select private.has_role('admin', 'manager')));

-- profiles: you see yourself, staff see everyone; only admin changes roles and activation.
-- Rows are created by the auth trigger and removed by the auth.users cascade.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));
create policy profiles_update on public.profiles for update to authenticated
  using ((select private.has_role('admin'))) with check ((select private.has_role('admin')));

-- teachers: staff see all; a teacher sees their own record (rates are private)
create policy teachers_select on public.teachers for select to authenticated
  using ((select private.is_staff()) or id = (select private.my_teacher_id()));
create policy teachers_insert on public.teachers for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy teachers_update on public.teachers for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy teachers_delete on public.teachers for delete to authenticated
  using ((select private.has_role('admin')));

-- teacher_shifts
create policy teacher_shifts_select on public.teacher_shifts for select to authenticated
  using ((select private.is_staff()) or teacher_id = (select private.my_teacher_id()));
create policy teacher_shifts_insert on public.teacher_shifts for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy teacher_shifts_update on public.teacher_shifts for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy teacher_shifts_delete on public.teacher_shifts for delete to authenticated
  using ((select private.has_role('admin', 'manager')));

-- teacher_work_logs
create policy teacher_work_logs_select on public.teacher_work_logs for select to authenticated
  using ((select private.is_staff()) or teacher_id = (select private.my_teacher_id()));
create policy teacher_work_logs_insert on public.teacher_work_logs for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy teacher_work_logs_update on public.teacher_work_logs for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy teacher_work_logs_delete on public.teacher_work_logs for delete to authenticated
  using ((select private.has_role('admin', 'manager')));

-- courses: everyone active reads the catalogue
create policy courses_select on public.courses for select to authenticated
  using ((select private.current_app_role()) is not null);
create policy courses_insert on public.courses for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy courses_update on public.courses for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy courses_delete on public.courses for delete to authenticated
  using ((select private.has_role('admin')));

-- groups
create policy groups_select on public.groups for select to authenticated
  using ((select private.is_staff()) or private.teaches_group(id));
create policy groups_insert on public.groups for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy groups_update on public.groups for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy groups_delete on public.groups for delete to authenticated
  using ((select private.has_role('admin')));

-- students
create policy students_select on public.students for select to authenticated
  using ((select private.is_staff()) or private.teaches_student(id));
create policy students_insert on public.students for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy students_update on public.students for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy students_delete on public.students for delete to authenticated
  using ((select private.has_role('admin')));

-- enrollments
create policy enrollments_select on public.enrollments for select to authenticated
  using ((select private.is_staff()) or private.teaches_group(group_id));
create policy enrollments_insert on public.enrollments for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy enrollments_update on public.enrollments for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy enrollments_delete on public.enrollments for delete to authenticated
  using ((select private.has_role('admin')));

-- payments: staff only; teachers never see money
create policy payments_select on public.payments for select to authenticated
  using ((select private.is_staff()));
create policy payments_insert on public.payments for insert to authenticated
  with check ((select private.is_staff()));
create policy payments_update on public.payments for update to authenticated
  using ((select private.has_role('admin', 'accountant'))) with check ((select private.has_role('admin', 'accountant')));
create policy payments_delete on public.payments for delete to authenticated
  using ((select private.has_role('admin')));

-- expenses: staff read; admin and accountant write
create policy expenses_select on public.expenses for select to authenticated
  using ((select private.is_staff()));
create policy expenses_insert on public.expenses for insert to authenticated
  with check ((select private.has_role('admin', 'accountant')));
create policy expenses_update on public.expenses for update to authenticated
  using ((select private.has_role('admin', 'accountant'))) with check ((select private.has_role('admin', 'accountant')));
create policy expenses_delete on public.expenses for delete to authenticated
  using ((select private.has_role('admin', 'accountant')));

-- class_sessions: a teacher may update their own sessions (topic, status) but not reassign them
create policy class_sessions_select on public.class_sessions for select to authenticated
  using ((select private.is_staff()) or teacher_id = (select private.my_teacher_id()) or private.teaches_group(group_id));
create policy class_sessions_insert on public.class_sessions for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy class_sessions_update on public.class_sessions for update to authenticated
  using ((select private.has_role('admin', 'manager')) or teacher_id = (select private.my_teacher_id()))
  with check ((select private.has_role('admin', 'manager')) or teacher_id = (select private.my_teacher_id()));
create policy class_sessions_delete on public.class_sessions for delete to authenticated
  using ((select private.has_role('admin', 'manager')));

-- attendance
create policy attendance_select on public.attendance for select to authenticated
  using ((select private.is_staff()) or private.teaches_session(session_id));
create policy attendance_insert on public.attendance for insert to authenticated
  with check ((select private.has_role('admin', 'manager')) or private.teaches_session(session_id));
create policy attendance_update on public.attendance for update to authenticated
  using ((select private.has_role('admin', 'manager')) or private.teaches_session(session_id))
  with check ((select private.has_role('admin', 'manager')) or private.teaches_session(session_id));
create policy attendance_delete on public.attendance for delete to authenticated
  using ((select private.has_role('admin', 'manager')) or private.teaches_session(session_id));

-- exam_results
create policy exam_results_select on public.exam_results for select to authenticated
  using ((select private.is_staff()) or private.teaches_student(student_id));
create policy exam_results_insert on public.exam_results for insert to authenticated
  with check ((select private.has_role('admin', 'manager')) or private.teaches_student(student_id));
create policy exam_results_update on public.exam_results for update to authenticated
  using ((select private.has_role('admin', 'manager')) or private.teaches_student(student_id))
  with check ((select private.has_role('admin', 'manager')) or private.teaches_student(student_id));
create policy exam_results_delete on public.exam_results for delete to authenticated
  using ((select private.has_role('admin', 'manager')));

-- leads: admissions is run by admin and manager
create policy leads_select on public.leads for select to authenticated
  using ((select private.has_role('admin', 'manager')));
create policy leads_insert on public.leads for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy leads_update on public.leads for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy leads_delete on public.leads for delete to authenticated
  using ((select private.has_role('admin', 'manager')));
