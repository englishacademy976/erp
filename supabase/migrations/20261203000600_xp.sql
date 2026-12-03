-- Experience points (XP), levels and badges for students.
--
-- XP is an append-only ledger written only by the database: triggers turn real events into points (attendance, exam
-- results, a completed portal profile, attendance streaks) and teachers add small awards through award_xp(), which
-- checks that the student is theirs and caps the points per day. Nobody can write xp_events through the API, so XP
-- cannot be farmed from the portal. Each event is unique per (student, source, reference), which makes every trigger
-- idempotent. Bulk loads switch the triggers off with set_config('eam.xp', 'off', true) and call private.backfill_xp().

create table public.xp_sources (
  code text primary key,
  label text not null,
  points integer not null check (points between 0 and 500)
);
insert into public.xp_sources (code, label, points) values
  ('attendance_present', 'Хичээлд ирсэн', 10),
  ('attendance_late', 'Хичээлд хоцорч ирсэн', 5),
  ('streak_5', '5 хичээл дараалан ирсэн', 25),
  ('exam_taken', 'Шалгалт өгсөн', 20),
  ('exam_improved', 'Шалгалтын оноо ахисан', 30),
  ('profile_completed', 'Профайлаа бөглөсөн', 30),
  ('teacher_award', 'Багшийн шагнал', 0);

create table public.xp_levels (
  level integer primary key check (level > 0),
  min_xp integer not null unique check (min_xp >= 0),
  title text not null
);
insert into public.xp_levels (level, min_xp, title) values
  (1, 0, 'Шинэхэн'),
  (2, 100, 'Суралцагч'),
  (3, 250, 'Хичээнгүй'),
  (4, 500, 'Ахисан'),
  (5, 900, 'Мэргэшсэн'),
  (6, 1400, 'Тэргүүний'),
  (7, 2100, 'Аварга'),
  (8, 3000, 'Домог');

create table public.xp_events (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.students (id) on delete cascade,
  source text not null references public.xp_sources (code),
  ref_id text not null check (length(ref_id) <= 64),
  points integer not null check (points between -500 and 500),
  note text check (length(note) <= 200),
  awarded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id, source, ref_id)
);
create index xp_events_student_idx on public.xp_events (student_id, created_at desc);
create index xp_events_awarder_idx on public.xp_events (awarded_by, created_at) where awarded_by is not null;

create table public.badges (
  code text primary key,
  name text not null,
  description text not null,
  icon text not null
);
insert into public.badges (code, name, description, icon) values
  ('first_lesson', 'Анхны алхам', 'Анхны хичээлдээ ирсэн', 'sprout'),
  ('attendance_25', 'Тогтвортой', '25 хичээлд ирсэн', 'calendar-check'),
  ('streak_5', 'Тасралтгүй', '5 хичээл дараалан ирсэн', 'flame'),
  ('exam_taken', 'Зоригтой', 'Анхны шалгалтаа өгсөн', 'pencil'),
  ('ielts_7', 'IELTS 7+', 'IELTS mock шалгалтад 7.0-аас дээш авсан', 'trophy'),
  ('xp_500', '500 XP', '500 XP цуглуулсан', 'star'),
  ('xp_1000', '1000 XP', '1000 XP цуглуулсан', 'stars'),
  ('profile_done', 'Танилцуулга', 'Порталын профайлаа бөглөсөн', 'user-check');

create table public.student_badges (
  student_id uuid not null references public.students (id) on delete cascade,
  badge_code text not null references public.badges (code),
  earned_at timestamptz not null default now(),
  primary key (student_id, badge_code)
);

-- Reference tables are readable by staff; students read everything through portal_* functions.
grant select on public.xp_sources, public.xp_levels, public.badges to authenticated, service_role;
grant select on public.xp_events, public.student_badges to authenticated, service_role;
alter table public.xp_sources enable row level security;
alter table public.xp_levels enable row level security;
alter table public.badges enable row level security;
alter table public.xp_events enable row level security;
alter table public.student_badges enable row level security;

create policy xp_sources_select on public.xp_sources for select to authenticated using ((select private.is_employee()));
create policy xp_levels_select on public.xp_levels for select to authenticated using ((select private.is_employee()));
create policy badges_select on public.badges for select to authenticated using ((select private.is_employee()));
create policy xp_events_select on public.xp_events for select to authenticated
  using ((select private.is_staff()) or private.teaches_student(student_id));
create policy student_badges_select on public.student_badges for select to authenticated
  using ((select private.is_staff()) or private.teaches_student(student_id));

-- Totals and levels per student, for staff screens (RLS on xp_events applies through security_invoker).
create view public.student_xp with (security_invoker = true) as
select
  x.student_id,
  sum(x.points)::integer as xp,
  (select l.level from public.xp_levels l where l.min_xp <= greatest(sum(x.points), 0) order by l.min_xp desc limit 1) as level
from public.xp_events x
group by x.student_id;
grant select on public.student_xp to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Badges follow from the ledger.
-- ---------------------------------------------------------------------------
create function private.evaluate_badges(p_student uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_total integer;
  v_lessons integer;
begin
  select coalesce(sum(points), 0), count(*) filter (where source in ('attendance_present', 'attendance_late'))
  into v_total, v_lessons
  from public.xp_events where student_id = p_student;

  insert into public.student_badges (student_id, badge_code)
  select p_student, b.code
  from (values
    ('first_lesson', v_lessons >= 1),
    ('attendance_25', v_lessons >= 25),
    ('streak_5', exists (select 1 from public.xp_events where student_id = p_student and source = 'streak_5')),
    ('exam_taken', exists (select 1 from public.xp_events where student_id = p_student and source = 'exam_taken')),
    ('ielts_7', exists (select 1 from public.exam_results where student_id = p_student and exam = 'ielts_mock' and overall >= 7)),
    ('xp_500', v_total >= 500),
    ('xp_1000', v_total >= 1000),
    ('profile_done', exists (select 1 from public.xp_events where student_id = p_student and source = 'profile_completed'))
  ) as b(code, earned)
  where b.earned
  on conflict do nothing;
end;
$$;

create function private.after_xp_event()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if current_setting('eam.xp', true) = 'off' then
    return null;
  end if;
  perform private.evaluate_badges(new.student_id);
  return null;
end;
$$;

create trigger after_xp_event after insert on public.xp_events for each row execute function private.after_xp_event();

-- ---------------------------------------------------------------------------
-- Attendance: present +10, late +5, nothing for absent or excused; changing a mark later replaces the points.
-- Only for lessons that have already started, so future lessons cannot be pre-marked for points.
-- Every 5th lesson in a row attended gives a streak bonus.
-- ---------------------------------------------------------------------------
create function private.xp_from_attendance()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_source text;
  v_started boolean;
  v_streak integer;
begin
  if current_setting('eam.xp', true) = 'off' then
    return null;
  end if;
  if tg_op in ('UPDATE', 'DELETE') then
    delete from public.xp_events
    where student_id = old.student_id and ref_id = old.session_id::text and source in ('attendance_present', 'attendance_late', 'streak_5');
  end if;
  if tg_op = 'DELETE' then
    return null;
  end if;

  v_source := case new.status when 'present' then 'attendance_present' when 'late' then 'attendance_late' end;
  select s.starts_at <= now() into v_started from public.class_sessions s where s.id = new.session_id;
  if v_source is null or not coalesce(v_started, false) then
    return null;
  end if;

  insert into public.xp_events (student_id, source, ref_id, points)
  select new.student_id, v_source, new.session_id::text, x.points from public.xp_sources x where x.code = v_source
  on conflict do nothing;

  -- Lessons attended in a row, newest first, up to the first absence.
  select count(*) into v_streak
  from (
    select a.status, s.starts_at,
           bool_and(a.status in ('present', 'late')) over (order by s.starts_at desc rows between unbounded preceding and current row) as unbroken
    from public.attendance a join public.class_sessions s on s.id = a.session_id
    where a.student_id = new.student_id and s.starts_at <= now() and a.status <> 'excused'
  ) t
  where t.unbroken;
  if v_streak > 0 and v_streak % 5 = 0 then
    insert into public.xp_events (student_id, source, ref_id, points)
    select new.student_id, 'streak_5', new.session_id::text, x.points from public.xp_sources x where x.code = 'streak_5'
    on conflict do nothing;
  end if;
  return null;
end;
$$;

create trigger xp_from_attendance after insert or update of status or delete on public.attendance
  for each row execute function private.xp_from_attendance();

-- Exam results: +20 for taking one, +30 more when it beats the student's previous best on the same exam.
create function private.xp_from_exam()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_best numeric;
begin
  if current_setting('eam.xp', true) = 'off' then
    return null;
  end if;
  insert into public.xp_events (student_id, source, ref_id, points)
  select new.student_id, 'exam_taken', new.id::text, x.points from public.xp_sources x where x.code = 'exam_taken'
  on conflict do nothing;
  select max(r.overall) into v_best from public.exam_results r
  where r.student_id = new.student_id and r.exam = new.exam and r.id <> new.id and r.taken_on <= new.taken_on;
  if v_best is not null and new.overall > v_best then
    insert into public.xp_events (student_id, source, ref_id, points)
    select new.student_id, 'exam_improved', new.id::text, x.points from public.xp_sources x where x.code = 'exam_improved'
    on conflict do nothing;
  end if;
  return null;
end;
$$;

create trigger xp_from_exam after insert on public.exam_results for each row execute function private.xp_from_exam();

-- ---------------------------------------------------------------------------
-- A teacher's award: 1-20 points for one of the teacher's current students, at most 50 points per student per day from
-- the same teacher. Office managers may award too. Every award is audited.
-- ---------------------------------------------------------------------------
create function private.teaches_current_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.groups g on g.id = e.group_id
    where e.student_id = p_student and e.status = 'active' and g.status in ('planned', 'active')
      and (g.teacher_id = private.my_teacher_id()
           or exists (select 1 from public.class_sessions s where s.group_id = g.id and s.teacher_id = private.my_teacher_id()))
  )
$$;

create function public.award_xp(p_student uuid, p_points integer, p_note text)
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
  v_today integer;
  v_total integer;
begin
  if not (private.has_role('admin', 'manager') or private.teaches_current_student(p_student)) then
    raise exception 'You can only award XP to your own students' using errcode = '42501';
  end if;
  if p_points is null or p_points not between 1 and 20 then
    raise exception 'An award is between 1 and 20 XP' using errcode = '22023';
  end if;
  if p_note is null or length(trim(p_note)) not between 2 and 200 then
    raise exception 'Say what the award is for' using errcode = '22023';
  end if;
  select coalesce(sum(points), 0) into v_today from public.xp_events
  where student_id = p_student and awarded_by = v_actor and source = 'teacher_award'
    and created_at >= date_trunc('day', now() at time zone 'Asia/Ulaanbaatar') at time zone 'Asia/Ulaanbaatar';
  if v_today + p_points > 50 then
    raise exception 'At most 50 XP per student per day' using errcode = '22023';
  end if;

  insert into public.xp_events (student_id, source, ref_id, points, note, awarded_by)
  values (p_student, 'teacher_award', gen_random_uuid()::text, p_points, trim(p_note), v_actor);
  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id, changes)
  values (v_actor, private.current_app_role(), 'event', 'xp_events', p_student::text, jsonb_build_object('event', 'xp_awarded', 'points', p_points));

  select coalesce(sum(points), 0) into v_total from public.xp_events where student_id = p_student;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------------
-- Set-based backfill for bulk loads (the seed) and for data that existed before XP: same rules as the triggers.
-- ---------------------------------------------------------------------------
create function private.backfill_xp()
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_count integer;
begin
  -- Row triggers would recompute badges once per inserted event; this function does it once, set-based, at the end.
  perform set_config('eam.xp', 'off', true);

  insert into public.xp_events (student_id, source, ref_id, points, created_at)
  select a.student_id, case a.status when 'present' then 'attendance_present' else 'attendance_late' end, a.session_id::text,
         case a.status when 'present' then 10 else 5 end, s.starts_at
  from public.attendance a join public.class_sessions s on s.id = a.session_id
  where a.status in ('present', 'late') and s.starts_at <= now()
  on conflict do nothing;

  -- Streak bonus on every 5th lesson of each unbroken run.
  insert into public.xp_events (student_id, source, ref_id, points, created_at)
  select r.student_id, 'streak_5', r.session_id::text, 25, r.starts_at
  from (
    select t.*, row_number() over (partition by t.student_id, t.run order by t.starts_at) as n
    from (
      select a.student_id, a.session_id, s.starts_at, a.status,
             count(*) filter (where a.status = 'absent') over (partition by a.student_id order by s.starts_at) as run
      from public.attendance a join public.class_sessions s on s.id = a.session_id
      where s.starts_at <= now() and a.status <> 'excused'
    ) t
    where t.status in ('present', 'late')
  ) r
  where r.n % 5 = 0
  on conflict do nothing;

  insert into public.xp_events (student_id, source, ref_id, points, created_at)
  select r.student_id, 'exam_taken', r.id::text, 20, r.taken_on::timestamptz from public.exam_results r
  on conflict do nothing;

  insert into public.xp_events (student_id, source, ref_id, points, created_at)
  select r.student_id, 'exam_improved', r.id::text, 30, r.taken_on::timestamptz
  from (
    select r.*, max(r.overall) over (partition by r.student_id, r.exam order by r.taken_on, r.created_at rows between unbounded preceding and 1 preceding) as best
    from public.exam_results r
  ) r
  where r.best is not null and r.overall > r.best
  on conflict do nothing;

  get diagnostics v_count = row_count;

  insert into public.student_badges (student_id, badge_code)
  select x.student_id, b.code
  from (
    select student_id, sum(points) as total,
           count(*) filter (where source in ('attendance_present', 'attendance_late')) as lessons,
           bool_or(source = 'streak_5') as streak,
           bool_or(source = 'exam_taken') as exam
    from public.xp_events group by student_id
  ) x
  cross join lateral (values
    ('first_lesson', x.lessons >= 1),
    ('attendance_25', x.lessons >= 25),
    ('streak_5', x.streak),
    ('exam_taken', x.exam),
    ('xp_500', x.total >= 500),
    ('xp_1000', x.total >= 1000)
  ) as b(code, earned)
  where b.earned
  on conflict do nothing;

  insert into public.student_badges (student_id, badge_code)
  select distinct r.student_id, 'ielts_7' from public.exam_results r where r.exam = 'ielts_mock' and r.overall >= 7
  on conflict do nothing;

  return v_count;
end;
$$;

revoke execute on function
  private.evaluate_badges(uuid),
  private.after_xp_event(),
  private.xp_from_attendance(),
  private.xp_from_exam(),
  private.backfill_xp()
from public, anon, authenticated;
revoke execute on function private.teaches_current_student(uuid) from public, anon;
grant execute on function private.teaches_current_student(uuid) to authenticated, service_role;
revoke execute on function public.award_xp(uuid, integer, text) from public, anon;
grant execute on function public.award_xp(uuid, integer, text) to authenticated;

-- Existing data earns its XP once.
select private.backfill_xp();
