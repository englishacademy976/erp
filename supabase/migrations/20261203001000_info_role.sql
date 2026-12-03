-- What the information officer ('info') may do: reception and admissions.
--   reads and writes  leads (not delete), students (create and update contact details)
--   reads             classes, enrolments (who is in which class), the timetable, the catalogue, teacher names
--   never             payments, expenses, balances, teacher rates and pay, staff accounts, settings, the audit log
--
-- Teacher names reach the timetable and class lists through private.teacher_label / public.teacher_names, which return
-- only a name and colour, so neither the information officer nor teachers ever read the teachers table (and its rates).

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function private.is_employee()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_role('admin', 'manager', 'teacher', 'info')
$$;

create or replace function private.is_employee_profile(p_profile_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = p_profile_id and p.is_active and p.role in ('director', 'admin', 'manager', 'teacher', 'info')
  )
$$;

-- Admissions: the office and the information officer.
create function private.can_admit()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select private.has_role('admin', 'manager', 'info')
$$;

-- A teacher's display name and colour, for any academy employee.
create function private.teacher_label(p_teacher uuid)
returns table (full_name text, color text)
language sql stable security definer set search_path = ''
as $$
  select t.full_name, t.color from public.teachers t where t.id = p_teacher and private.is_employee()
$$;

create function public.teacher_names()
returns table (id uuid, full_name text, color text, is_active boolean)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.full_name, t.color, t.is_active from public.teachers t where private.is_employee() order by t.full_name
$$;

revoke execute on function private.can_admit(), private.teacher_label(uuid), public.teacher_names() from public, anon;
grant execute on function private.can_admit(), private.teacher_label(uuid), public.teacher_names() to authenticated, service_role;

-- Class lists show the teacher's name to everyone who may see the class (the view no longer reads the teachers table).
create or replace view public.group_overview with (security_invoker = true) as
select
  g.id,
  g.code,
  g.course_id,
  g.teacher_id,
  g.room_id,
  g.branch_id,
  g.start_date,
  g.end_date,
  g.weekdays,
  g.start_time,
  g.end_time,
  g.capacity,
  g.status,
  c.name as course_name,
  c.program,
  c.level,
  c.price,
  t.full_name as teacher_name,
  t.color as teacher_color,
  r.name as room_name,
  b.name as branch_name,
  (select count(*) from public.enrollments e where e.group_id = g.id and e.status = 'active') as enrolled
from public.groups g
join public.courses c on c.id = g.course_id
left join lateral private.teacher_label(g.teacher_id) t on true
left join public.rooms r on r.id = g.room_id
left join public.branches b on b.id = g.branch_id;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------
drop policy leads_select on public.leads;
drop policy leads_insert on public.leads;
drop policy leads_update on public.leads;
create policy leads_select on public.leads for select to authenticated using ((select private.can_admit()));
create policy leads_insert on public.leads for insert to authenticated with check ((select private.can_admit()));
create policy leads_update on public.leads for update to authenticated
  using ((select private.can_admit())) with check ((select private.can_admit()));

drop policy students_select on public.students;
drop policy students_insert on public.students;
drop policy students_update on public.students;
create policy students_select on public.students for select to authenticated
  using ((select private.is_staff()) or (select private.has_role('info')) or private.teaches_student(id));
create policy students_insert on public.students for insert to authenticated with check ((select private.can_admit()));
create policy students_update on public.students for update to authenticated
  using ((select private.can_admit())) with check ((select private.can_admit()));

drop policy groups_select on public.groups;
create policy groups_select on public.groups for select to authenticated
  using ((select private.is_staff()) or (select private.has_role('info')) or private.teaches_group(id));

drop policy enrollments_select on public.enrollments;
create policy enrollments_select on public.enrollments for select to authenticated
  using ((select private.is_staff()) or (select private.has_role('info')) or private.teaches_group(group_id));

drop policy class_sessions_select on public.class_sessions;
create policy class_sessions_select on public.class_sessions for select to authenticated
  using (
    (select private.is_staff()) or (select private.has_role('info'))
    or teacher_id = (select private.my_teacher_id()) or private.teaches_group(group_id)
  );
