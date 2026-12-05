-- Every student has a phone number. It is the one column the office reads and edits (students.phone): the student gives it on their first
-- visit to the student site, or on their next visit if they came before this, and changes it in their settings. A lead from the admissions
-- site brings it when the office makes them a student.

-- A Mongolian number as stored: its eight digits, without spaces, dashes or +976. Null when the text is not one.
create function private.mobile(p text)
returns text
language sql immutable set search_path = ''
as $$
  select case when d ~ '^[0-9]{8}$' then d when d ~ '^976[0-9]{8}$' then right(d, 8) end
  from (select regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g') as d) x
$$;
revoke execute on function private.mobile(text) from public, anon;

-- The rate limits count students changing their number, and the admissions site's sign-ups: its bucket was missing, so the table refused
-- every hit and the limit let everything through.
alter table private.rate_limits drop constraint rate_limits_bucket_check;
alter table private.rate_limits
  add constraint rate_limits_bucket_check check (bucket in ('sign_in', 'client_error', 'invite', 'password', 'registration', 'phone'));

-- ---------------------------------------------------------------------------
-- The student site reads the number, and whether it is still to be given.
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
  details_needed boolean,
  phone text,
  phone_needed boolean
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
    s.details_at is null,
    nullif(btrim(s.phone), ''),
    nullif(btrim(s.phone), '') is null
  from me
  join public.students s on s.id = me.id
  left join public.branches b on b.id = s.branch_id
  left join public.student_profiles sp on sp.student_id = s.id
  left join lateral (select l.level, l.title, l.min_xp from public.xp_levels l where l.min_xp <= greatest(me.xp, 0) order by l.min_xp desc limit 1) lv on true
$$;

-- ---------------------------------------------------------------------------
-- The first visit now asks for the number too. Name, age and gender go in once; the number can change later.
-- ---------------------------------------------------------------------------
drop function public.portal_save_details(text, text, integer, text);
create function public.portal_save_details(p_last_name text, p_first_name text, p_age integer, p_gender text, p_phone text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_last text := btrim(coalesce(p_last_name, ''));
  v_first text := btrim(coalesce(p_first_name, ''));
  v_phone text := private.mobile(p_phone);
begin
  if v_student is null then
    raise exception 'Not a student' using errcode = '42501';
  end if;
  if length(v_last) not between 1 and 80 or length(v_first) not between 1 and 80
     or coalesce(p_age, 0) not between 4 and 99 or coalesce(p_gender, '') not in ('male', 'female') or v_phone is null then
    raise exception 'Name, age, gender and phone are needed' using errcode = '22023';
  end if;
  update public.students
  set last_name = v_last, first_name = v_first, gender = p_gender, phone = v_phone, details_at = now(),
      birth_year = extract(year from now() at time zone 'Asia/Ulaanbaatar')::integer - p_age
  where id = v_student and details_at is null;
  if not found then
    raise exception 'The details were already given' using errcode = '23505';
  end if;
  update public.profiles set full_name = v_last || ' ' || v_first where id = (select auth.uid());
end;
$$;

-- The student's own number, from the settings or from a visit that asks for it. It changes the office's record at once.
create function public.portal_save_phone(p_phone text)
returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_phone text := private.mobile(p_phone);
begin
  if v_student is null then
    raise exception 'Not a student' using errcode = '42501';
  end if;
  if v_phone is null then
    raise exception 'An eight-digit number is needed' using errcode = '22023';
  end if;
  update public.students set phone = v_phone where id = v_student and phone is distinct from v_phone;
  return v_phone;
end;
$$;

revoke execute on function
  public.portal_me(),
  public.portal_save_details(text, text, integer, text, text),
  public.portal_save_phone(text)
from public, anon;
grant execute on function
  public.portal_me(),
  public.portal_save_details(text, text, integer, text, text),
  public.portal_save_phone(text)
to authenticated;
