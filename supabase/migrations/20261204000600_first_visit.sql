-- A class teacher adds a student by Gmail alone. The student says who they are on their first visit: name, age and gender, once.

alter table public.students
  add column gender text check (gender in ('male', 'female')),
  -- Students give their age; the year keeps it right next year too. The office may record the exact birth_date.
  add column birth_year smallint check (birth_year between 1920 and 2100),
  add column details_at timestamptz;
comment on column public.students.details_at is 'When the student filled in their own details, on their first visit to the student site';

-- ---------------------------------------------------------------------------
-- A new student in the teacher's own class, known only by the account they sign in with: all of it or none. Until they give their
-- name they go by the first part of their Gmail. The tuition is the course price, as when the office enrols without naming a sum.
-- ---------------------------------------------------------------------------
drop function public.register_class_student(uuid, text, text, uuid);
create function public.register_class_student(p_group uuid, p_user uuid)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_group public.groups;
  v_email text;
  v_student uuid;
begin
  if not private.leads_class(p_group) then
    raise exception 'You can only register students in your own class' using errcode = '42501';
  end if;
  select p.email into v_email from public.profiles p where p.id = p_user;
  -- Locks the class, so two registrations at once cannot both take the last seat.
  select * into v_group from public.groups where id = p_group for update;
  if (select count(*) from public.enrollments e where e.group_id = p_group and e.status = 'active') >= v_group.capacity then
    raise exception 'The class is full' using errcode = '23514';
  end if;

  insert into public.students (last_name, first_name, status, branch_id, email)
  values ('', split_part(coalesce(v_email, ''), '@', 1), 'active', v_group.branch_id, v_email)
  returning id into v_student;
  insert into public.enrollments (student_id, group_id, enrolled_on, tuition)
  select v_student, p_group, (now() at time zone 'Asia/Ulaanbaatar')::date, c.price from public.courses c where c.id = v_group.course_id;
  perform public.link_portal_account(p_user, v_student);
  return v_student;
end;
$$;

-- ---------------------------------------------------------------------------
-- The student site: whether the details are still to be given, and giving them. Once; the office corrects them afterwards.
-- ---------------------------------------------------------------------------
drop function public.portal_me();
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
  badges integer,
  details_needed boolean
)
language sql stable security definer set search_path = ''
as $$
  with me as (
    select s.id, coalesce((select sum(x.points) from public.xp_events x where x.student_id = s.id), 0)::integer as xp
    from public.students s
    where s.id = private.my_student_id()
  )
  select
    'student'::text, s.id, s.code, s.first_name, s.last_name, s.level, s.target_score, b.name,
    sp.nickname, coalesce(sp.avatar, 'owl'), sp.goal, coalesce(sp.interests, '{}'), sp.bio, coalesce(sp.leaderboard_opt_in, true),
    sp.completed_at is not null,
    me.xp, lv.level, lv.title, lv.min_xp,
    (select min(n.min_xp) from public.xp_levels n where n.min_xp > me.xp),
    (select count(*)::integer from public.student_badges sb where sb.student_id = s.id),
    s.details_at is null
  from me
  join public.students s on s.id = me.id
  left join public.branches b on b.id = s.branch_id
  left join public.student_profiles sp on sp.student_id = s.id
  left join lateral (select l.level, l.title, l.min_xp from public.xp_levels l where l.min_xp <= greatest(me.xp, 0) order by l.min_xp desc limit 1) lv on true
$$;

create function public.portal_save_details(p_last_name text, p_first_name text, p_age integer, p_gender text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_last text := btrim(coalesce(p_last_name, ''));
  v_first text := btrim(coalesce(p_first_name, ''));
begin
  if v_student is null then
    raise exception 'Not a student' using errcode = '42501';
  end if;
  if length(v_last) not between 1 and 80 or length(v_first) not between 1 and 80
     or coalesce(p_age, 0) not between 4 and 99 or coalesce(p_gender, '') not in ('male', 'female') then
    raise exception 'Name, age and gender are needed' using errcode = '22023';
  end if;
  update public.students
  set last_name = v_last, first_name = v_first, gender = p_gender, details_at = now(),
      birth_year = extract(year from now() at time zone 'Asia/Ulaanbaatar')::integer - p_age
  where id = v_student and details_at is null;
  if not found then
    raise exception 'The details were already given' using errcode = '23505';
  end if;
  update public.profiles set full_name = v_last || ' ' || v_first where id = (select auth.uid());
end;
$$;

-- Classmates see nobody who has not given a name yet: until then they go by part of their Gmail.
create or replace function public.portal_leaderboard(p_student uuid)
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
    where s.last_name <> ''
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

revoke execute on function
  public.register_class_student(uuid, uuid),
  public.portal_me(),
  public.portal_save_details(text, text, integer, text)
from public, anon;
grant execute on function
  public.register_class_student(uuid, uuid),
  public.portal_me(),
  public.portal_save_details(text, text, integer, text)
to authenticated;
