-- The class teacher registers the students of their own class by Gmail and lets them in to the student site. The office could
-- always do this one student at a time; money, other classes and closing an account stay with the office.
--
-- The office opens several classes at once, each with its lessons.

-- Whether the caller is the teacher this current class belongs to (covering a lesson does not count).
create function private.leads_class(p_group uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group and g.status in ('planned', 'active') and g.teacher_id = private.my_teacher_id()
  )
$$;
revoke execute on function private.leads_class(uuid) from public, anon;
grant execute on function private.leads_class(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Who of a class can sign in, and with which Gmail: for its own teacher and the office.
-- ---------------------------------------------------------------------------
create function public.class_access(p_group uuid)
returns table (
  student_id uuid,
  code text,
  first_name text,
  last_name text,
  contact_email text,
  profile_id uuid,
  login_email text,
  login_active boolean,
  last_sign_in_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (private.leads_class(p_group) or private.has_role('admin', 'manager')) then
    raise exception 'Only the class teacher and the office manage who signs in' using errcode = '42501';
  end if;
  return query
  select s.id, s.code, s.first_name, s.last_name, s.email, p.id, p.email,
         coalesce(p.is_active and (u.banned_until is null or u.banned_until <= now()), false), u.last_sign_in_at
  from public.enrollments e
  join public.students s on s.id = e.student_id
  left join public.profiles p on p.id = s.profile_id
  left join auth.users u on u.id = p.id
  where e.group_id = p_group and e.status = 'active'
  order by s.last_name, s.first_name;
end;
$$;

-- ---------------------------------------------------------------------------
-- Joining an account to a student: the office for anyone, a class teacher for the students of their own class.
-- ---------------------------------------------------------------------------
create or replace function public.link_portal_account(p_user uuid, p_student uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  if not private.has_role('admin', 'manager')
     and not exists (
       select 1 from public.enrollments e where e.student_id = p_student and e.status = 'active' and private.leads_class(e.group_id)
     ) then
    raise exception 'Only the office and the class teacher can invite a student' using errcode = '42501';
  end if;
  select * into v_profile from public.profiles where id = p_user;
  if v_profile.id is null then
    raise exception 'No such account' using errcode = '22023';
  end if;
  if not exists (select 1 from public.students where id = p_student) then
    raise exception 'No such student' using errcode = '22023';
  end if;
  if exists (select 1 from public.students where id = p_student and profile_id is not null and profile_id <> p_user) then
    raise exception 'This student already has a portal account' using errcode = '23505';
  end if;
  if not (v_profile.role = 'student' and v_profile.is_active) then
    -- Only for a new account: private.guard_profile refuses to reopen one that was closed, unless an administrator asks.
    update public.profiles set role = 'student', is_active = true where id = p_user;
  end if;
  update public.students set profile_id = p_user where id = p_student;

  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id, changes)
  values ((select auth.uid()), private.current_app_role(), 'event', 'students', p_student::text, jsonb_build_object('event', 'portal_invited'));
end;
$$;

-- ---------------------------------------------------------------------------
-- A new student in the teacher's own class, with the account they sign in with: all of it or none. The tuition is the course
-- price, as when the office enrols without naming a sum; the office adjusts it.
-- ---------------------------------------------------------------------------
create function public.register_class_student(p_group uuid, p_last_name text, p_first_name text, p_user uuid)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_group public.groups;
  v_last text := btrim(coalesce(p_last_name, ''));
  v_first text := btrim(coalesce(p_first_name, ''));
  v_student uuid;
begin
  if not private.leads_class(p_group) then
    raise exception 'You can only register students in your own class' using errcode = '42501';
  end if;
  if length(v_last) not between 1 and 80 or length(v_first) not between 1 and 80 then
    raise exception 'A student needs a name' using errcode = '22023';
  end if;
  -- Locks the class, so two registrations at once cannot both take the last seat.
  select * into v_group from public.groups where id = p_group for update;
  if (select count(*) from public.enrollments e where e.group_id = p_group and e.status = 'active') >= v_group.capacity then
    raise exception 'The class is full' using errcode = '23514';
  end if;
  if exists (
    select 1 from public.enrollments e join public.students s on s.id = e.student_id
    where e.group_id = p_group and e.status = 'active' and lower(s.last_name) = lower(v_last) and lower(s.first_name) = lower(v_first)
  ) then
    raise exception 'This student is already in the class' using errcode = '23505';
  end if;

  insert into public.students (last_name, first_name, status, branch_id, email)
  values (v_last, v_first, 'active', v_group.branch_id, (select p.email from public.profiles p where p.id = p_user))
  returning id into v_student;
  insert into public.enrollments (student_id, group_id, enrolled_on, tuition)
  select v_student, p_group, (now() at time zone 'Asia/Ulaanbaatar')::date, c.price from public.courses c where c.id = v_group.course_id;
  perform public.link_portal_account(p_user, v_student);
  return v_student;
end;
$$;

-- ---------------------------------------------------------------------------
-- Opens classes with their whole lesson calendar, all or none. Runs as the caller: row policies decide who may.
-- ---------------------------------------------------------------------------
create function public.open_classes(p_classes jsonb)
returns integer
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_class public.groups;
  v_id uuid;
  v_count integer := 0;
begin
  for v_class in select * from jsonb_populate_recordset(null::public.groups, p_classes) loop
    insert into public.groups (code, course_id, teacher_id, room_id, branch_id, start_date, end_date, weekdays, start_time, end_time, capacity, status)
    values (v_class.code, v_class.course_id, v_class.teacher_id, v_class.room_id, v_class.branch_id, v_class.start_date, v_class.end_date,
            v_class.weekdays, v_class.start_time, v_class.end_time, v_class.capacity, v_class.status)
    returning id into v_id;
    perform public.generate_group_sessions(v_id);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke execute on function
  public.class_access(uuid),
  public.register_class_student(uuid, text, text, uuid),
  public.open_classes(jsonb)
from public, anon;
grant execute on function
  public.class_access(uuid),
  public.register_class_student(uuid, text, text, uuid),
  public.open_classes(jsonb)
to authenticated;
