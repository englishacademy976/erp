-- The student portal: student and parent accounts, the student's own profile, and the portal_* functions the portal app
-- reads everything through.
--
-- Portal users have no policies on the business tables. Each portal_* function is SECURITY DEFINER, checks that the caller
-- is that student (or a linked parent of that student) with an active account, and returns only the columns the portal
-- shows, so staff-only data (notes, guardian phones, teacher rates, payment notes) can never reach a student.

-- ---------------------------------------------------------------------------
-- Accounts
-- ---------------------------------------------------------------------------
alter table public.students add column profile_id uuid unique references public.profiles (id) on delete set null;

create table public.guardians (
  id uuid primary key default gen_random_uuid(),
  parent_profile_id uuid not null references public.profiles (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  relation text check (length(relation) <= 40),
  created_at timestamptz not null default now(),
  unique (parent_profile_id, student_id)
);
create index guardians_student_idx on public.guardians (student_id);

grant select, insert, delete on public.guardians to authenticated, service_role;
alter table public.guardians enable row level security;
create policy guardians_select on public.guardians for select to authenticated
  using ((select private.is_staff()) or parent_profile_id = (select auth.uid()));
create policy guardians_insert on public.guardians for insert to authenticated with check ((select private.has_role('admin', 'manager')));
create policy guardians_delete on public.guardians for delete to authenticated using ((select private.has_role('admin', 'manager')));
create trigger audit_row after insert or update or delete on public.guardians for each row execute function private.audit_row();

create table public.student_profiles (
  student_id uuid primary key references public.students (id) on delete cascade,
  nickname text check (length(nickname) between 1 and 40),
  avatar text not null default 'owl' check (avatar in ('owl', 'fox', 'panda', 'tiger', 'whale', 'eagle', 'koala', 'penguin', 'lion', 'rabbit')),
  goal text check (length(goal) <= 200),
  interests text[] not null default '{}' check (cardinality(interests) <= 8),
  bio text check (length(bio) <= 300),
  leaderboard_opt_in boolean not null default true,
  completed_at timestamptz,
  updated_at timestamptz not null default now()
);
grant select on public.student_profiles to authenticated, service_role;
alter table public.student_profiles enable row level security;
create policy student_profiles_select on public.student_profiles for select to authenticated
  using ((select private.is_staff()) or private.teaches_student(student_id));

-- A student record links only to a student account, a guardian row only to a parent account.
create function private.check_portal_link()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_profile uuid;
  v_role public.app_role;
begin
  -- Separate branches: each table's row type only has its own column.
  if tg_table_name = 'students' then
    v_profile := new.profile_id;
    v_role := 'student';
  else
    v_profile := new.parent_profile_id;
    v_role := 'parent';
  end if;
  if v_profile is not null and not exists (select 1 from public.profiles p where p.id = v_profile and p.role = v_role) then
    raise exception 'That account cannot be linked here' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function private.check_portal_link() from public, anon, authenticated;
create trigger check_portal_link before insert or update of profile_id on public.students for each row execute function private.check_portal_link();
create trigger check_portal_link before insert on public.guardians for each row execute function private.check_portal_link();

-- Office managers may turn a brand-new, never-activated account into a student or parent account (the portal invite);
-- everything else about roles stays with admins, directors and the engineer.
create or replace function private.guard_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if new.role = 'engineer' and not exists (select 1 from private.engineer_accounts e where e.user_id = new.id) then
    raise exception 'The engineer role is reserved' using errcode = '42501';
  end if;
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
  if new.role in ('student', 'parent') and new.is_active and not old.is_active and old.role = 'teacher'
     and not exists (select 1 from public.teachers t where t.profile_id = new.id)
     and private.has_role('admin', 'manager') then
    return new;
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

-- ---------------------------------------------------------------------------
-- Who the caller is in the portal
-- ---------------------------------------------------------------------------
create function private.my_student_id()
returns uuid
language sql stable security definer set search_path = ''
as $$
  select s.id from public.students s join public.profiles p on p.id = s.profile_id
  where s.profile_id = (select auth.uid()) and p.is_active and p.role = 'student'
$$;

create function private.can_view_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  -- coalesce: for a parent my_student_id() is null, and `x = null` is null, which must never count as "yes".
  select p_student is not null and (
    coalesce(p_student = private.my_student_id(), false)
    or exists (
      select 1 from public.guardians g join public.profiles p on p.id = g.parent_profile_id
      where g.student_id = p_student and g.parent_profile_id = (select auth.uid()) and p.is_active and p.role = 'parent'
    )
  )
$$;

create function private.assert_can_view(p_student uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if private.can_view_student(p_student) is not true then
    raise exception 'Not your student' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function private.my_student_id(), private.can_view_student(uuid), private.assert_can_view(uuid) from public, anon;
grant execute on function private.my_student_id(), private.can_view_student(uuid), private.assert_can_view(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Staff: link a freshly created account (made by server code with the Auth API) to a student, or as a parent.
-- ---------------------------------------------------------------------------
create function public.link_portal_account(p_user uuid, p_student uuid, p_kind text, p_relation text default null)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  if not private.has_role('admin', 'manager') then
    raise exception 'Only the office can invite to the portal' using errcode = '42501';
  end if;
  if p_kind not in ('student', 'parent') then
    raise exception 'Unknown account kind' using errcode = '22023';
  end if;
  select * into v_profile from public.profiles where id = p_user;
  if v_profile.id is null then
    raise exception 'No such account' using errcode = '22023';
  end if;
  if not exists (select 1 from public.students where id = p_student) then
    raise exception 'No such student' using errcode = '22023';
  end if;

  if p_kind = 'student' then
    if exists (select 1 from public.students where id = p_student and profile_id is not null and profile_id <> p_user) then
      raise exception 'This student already has a portal account' using errcode = '23505';
    end if;
    if not (v_profile.role = 'student' and v_profile.is_active) then
      update public.profiles set role = 'student', is_active = true where id = p_user;
    end if;
    update public.students set profile_id = p_user where id = p_student;
  else
    if not (v_profile.role = 'parent' and v_profile.is_active) then
      update public.profiles set role = 'parent', is_active = true where id = p_user;
    end if;
    insert into public.guardians (parent_profile_id, student_id, relation)
    values (p_user, p_student, nullif(trim(coalesce(p_relation, '')), ''))
    on conflict (parent_profile_id, student_id) do nothing;
  end if;

  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id, changes)
  values ((select auth.uid()), private.current_app_role(), 'event', 'students', p_student::text,
          jsonb_build_object('event', 'portal_invited', 'kind', p_kind));
end;
$$;

-- ---------------------------------------------------------------------------
-- Portal reads: one function per screen, explicit columns only.
-- ---------------------------------------------------------------------------

-- The caller's student (a student) or children (a parent), with profile, XP and level.
create function public.portal_me()
returns table (
  kind text,
  student_id uuid,
  code text,
  first_name text,
  last_name text,
  level public.cefr_level,
  target_score numeric,
  branch text,
  nickname text,
  avatar text,
  goal text,
  interests text[],
  bio text,
  leaderboard_opt_in boolean,
  profile_completed boolean,
  xp integer,
  xp_level integer,
  xp_title text,
  level_min integer,
  next_level_min integer,
  badges integer
)
language sql stable security definer set search_path = ''
as $$
  with mine as (
    select 'student'::text as kind, private.my_student_id() as id
    union all
    select 'parent', g.student_id
    from public.guardians g join public.profiles p on p.id = g.parent_profile_id
    where g.parent_profile_id = (select auth.uid()) and p.is_active and p.role = 'parent'
  ),
  totals as (
    select m.kind, m.id, coalesce((select sum(x.points) from public.xp_events x where x.student_id = m.id), 0)::integer as xp
    from mine m where m.id is not null
  )
  select
    t.kind, s.id, s.code, s.first_name, s.last_name, s.level, s.target_score, b.name,
    sp.nickname, coalesce(sp.avatar, 'owl'), sp.goal, coalesce(sp.interests, '{}'), sp.bio, coalesce(sp.leaderboard_opt_in, true),
    sp.completed_at is not null,
    t.xp, lv.level, lv.title, lv.min_xp,
    (select min(n.min_xp) from public.xp_levels n where n.min_xp > t.xp),
    (select count(*)::integer from public.student_badges sb where sb.student_id = s.id)
  from totals t
  join public.students s on s.id = t.id
  left join public.branches b on b.id = s.branch_id
  left join public.student_profiles sp on sp.student_id = s.id
  left join lateral (select l.level, l.title, l.min_xp from public.xp_levels l where l.min_xp <= greatest(t.xp, 0) order by l.min_xp desc limit 1) lv on true
  order by s.first_name
$$;

create function public.portal_schedule(p_student uuid, p_from date, p_to date)
returns table (
  session_id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  status public.session_status,
  group_code text,
  course_name text,
  teacher_name text,
  room_name text,
  topic text,
  attendance public.attendance_status
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  if p_to < p_from or p_to - p_from > 62 then
    raise exception 'Choose at most two months' using errcode = '22023';
  end if;
  return query
  select s.id, s.starts_at, s.ends_at, s.status, g.code, c.name, t.full_name, r.name, s.topic, a.status
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  join public.class_sessions s on s.group_id = g.id
  left join public.teachers t on t.id = s.teacher_id
  left join public.rooms r on r.id = s.room_id
  left join public.attendance a on a.session_id = s.id and a.student_id = e.student_id
  where e.student_id = p_student and e.status in ('active', 'completed')
    and s.starts_at >= (p_from::timestamp at time zone 'Asia/Ulaanbaatar')
    and s.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Ulaanbaatar')
  order by s.starts_at;
end;
$$;

create function public.portal_attendance(p_student uuid)
returns table (group_code text, course_name text, lessons integer, present integer, late integer, absent integer, excused integer, rate numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  return query
  select g.code, c.name,
         count(a.*)::integer,
         count(*) filter (where a.status = 'present')::integer,
         count(*) filter (where a.status = 'late')::integer,
         count(*) filter (where a.status = 'absent')::integer,
         count(*) filter (where a.status = 'excused')::integer,
         case when count(*) filter (where a.status <> 'excused') > 0
           then round(100.0 * count(*) filter (where a.status in ('present', 'late')) / count(*) filter (where a.status <> 'excused'), 1) end
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  left join public.class_sessions s on s.group_id = g.id
  left join public.attendance a on a.session_id = s.id and a.student_id = e.student_id
  where e.student_id = p_student
  group by g.id, g.code, c.name, g.start_date
  order by g.start_date desc;
end;
$$;

create function public.portal_results(p_student uuid)
returns table (exam public.exam_type, taken_on date, overall numeric, listening numeric, reading numeric, writing numeric, speaking numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  return query
  select r.exam, r.taken_on, r.overall, r.listening, r.reading, r.writing, r.speaking
  from public.exam_results r where r.student_id = p_student order by r.taken_on desc, r.created_at desc;
end;
$$;

create function public.portal_balances(p_student uuid)
returns table (group_code text, course_name text, status public.enrollment_status, due numeric, paid numeric, balance numeric)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  return query
  select g.code, c.name, e.status, (e.tuition - e.discount),
         coalesce(sum(p.amount), 0), (e.tuition - e.discount) - coalesce(sum(p.amount), 0)
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  left join public.payments p on p.enrollment_id = e.id
  where e.student_id = p_student
  group by e.id, g.code, c.name, e.status, e.tuition, e.discount, g.start_date
  order by g.start_date desc;
end;
$$;

create function public.portal_payments(p_student uuid)
returns table (paid_on date, amount numeric, method public.payment_method, receipt_no text, group_code text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  return query
  select p.paid_on, p.amount, p.method, p.receipt_no, g.code
  from public.payments p join public.enrollments e on e.id = p.enrollment_id join public.groups g on g.id = e.group_id
  where p.student_id = p_student
  order by p.paid_on desc, p.created_at desc;
end;
$$;

create function public.portal_xp(p_student uuid, p_limit integer default 30)
returns table (created_at timestamptz, label text, points integer, note text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  return query
  select x.created_at, s.label, x.points, case when x.source = 'teacher_award' then x.note end
  from public.xp_events x join public.xp_sources s on s.code = x.source
  where x.student_id = p_student
  order by x.created_at desc
  limit least(greatest(p_limit, 1), 100);
end;
$$;

create function public.portal_badges(p_student uuid)
returns table (code text, name text, description text, icon text, earned_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  return query
  select b.code, b.name, b.description, b.icon, sb.earned_at
  from public.badges b left join public.student_badges sb on sb.badge_code = b.code and sb.student_id = p_student
  order by sb.earned_at desc nulls last, b.name;
end;
$$;

-- Each of the student's current classes: the top ten by XP plus the student. Only classmates who opted in are listed,
-- by nickname or first name and initial, never by full name.
create function public.portal_leaderboard(p_student uuid)
returns table (group_code text, rank integer, display_name text, avatar text, xp integer, is_me boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_view(p_student);
  return query
  with my_groups as (
    select e.group_id from public.enrollments e join public.groups g on g.id = e.group_id
    where e.student_id = p_student and e.status = 'active' and g.status in ('planned', 'active')
  ),
  members as (
    select mg.group_id, s.id as student_id, s.first_name, s.last_name, sp.nickname, coalesce(sp.avatar, 'owl') as avatar,
           coalesce(sp.leaderboard_opt_in, true) as opted_in,
           coalesce((select sum(x.points) from public.xp_events x where x.student_id = s.id), 0)::integer as xp
    from my_groups mg
    join public.enrollments e on e.group_id = mg.group_id and e.status = 'active'
    join public.students s on s.id = e.student_id
    left join public.student_profiles sp on sp.student_id = s.id
  ),
  ranked as (
    select m.*, rank() over (partition by m.group_id order by m.xp desc)::integer as rk
    from members m where m.opted_in or m.student_id = p_student
  )
  select g.code, r.rk,
         coalesce(r.nickname, left(r.last_name, 1) || '. ' || r.first_name),
         r.avatar, r.xp, r.student_id = p_student
  from ranked r join public.groups g on g.id = r.group_id
  where r.rk <= 10 or r.student_id = p_student
  order by g.code, r.rk;
end;
$$;

-- The student's own profile. Completing it (nickname and goal) the first time gives profile XP.
create function public.portal_save_profile(
  p_nickname text,
  p_avatar text,
  p_goal text,
  p_interests text[],
  p_bio text,
  p_leaderboard_opt_in boolean
)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_complete boolean;
begin
  if v_student is null then
    raise exception 'Only a student can edit their profile' using errcode = '42501';
  end if;
  v_complete := nullif(trim(coalesce(p_nickname, '')), '') is not null and nullif(trim(coalesce(p_goal, '')), '') is not null;

  insert into public.student_profiles as sp (student_id, nickname, avatar, goal, interests, bio, leaderboard_opt_in, completed_at, updated_at)
  values (v_student, nullif(trim(p_nickname), ''), coalesce(nullif(p_avatar, ''), 'owl'), nullif(trim(p_goal), ''), coalesce(p_interests, '{}'),
          nullif(trim(p_bio), ''), coalesce(p_leaderboard_opt_in, true), case when v_complete then now() end, now())
  on conflict (student_id) do update set
    nickname = excluded.nickname,
    avatar = excluded.avatar,
    goal = excluded.goal,
    interests = excluded.interests,
    bio = excluded.bio,
    leaderboard_opt_in = excluded.leaderboard_opt_in,
    completed_at = coalesce(sp.completed_at, excluded.completed_at),
    updated_at = now();

  if v_complete then
    insert into public.xp_events (student_id, source, ref_id, points)
    select v_student, 'profile_completed', 'profile', x.points from public.xp_sources x where x.code = 'profile_completed'
    on conflict do nothing;
  end if;
end;
$$;

revoke execute on function
  public.link_portal_account(uuid, uuid, text, text),
  public.portal_me(),
  public.portal_schedule(uuid, date, date),
  public.portal_attendance(uuid),
  public.portal_results(uuid),
  public.portal_balances(uuid),
  public.portal_payments(uuid),
  public.portal_xp(uuid, integer),
  public.portal_badges(uuid),
  public.portal_leaderboard(uuid),
  public.portal_save_profile(text, text, text, text[], text, boolean)
from public, anon;

grant execute on function
  public.link_portal_account(uuid, uuid, text, text),
  public.portal_me(),
  public.portal_schedule(uuid, date, date),
  public.portal_attendance(uuid),
  public.portal_results(uuid),
  public.portal_balances(uuid),
  public.portal_payments(uuid),
  public.portal_xp(uuid, integer),
  public.portal_badges(uuid),
  public.portal_leaderboard(uuid),
  public.portal_save_profile(text, text, text, text[], text, boolean)
to authenticated;
