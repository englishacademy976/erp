-- The teacher's area in the staff app (/teacher): every class they teach, and inside each class how each student is doing
-- with homework, the daily words and XP. The timetable itself stays with the training office.
--
-- Teachers could read most of these rows through RLS, but one policy check per row adds up over a class's marks, words and
-- hand-ins. These functions check once that the caller teaches the class (or works in the office) and return only the
-- columns the screens show.

-- The daily-word plan of a class: its course's deck and the day the class is on (same rule as private.vocab_plan).
create function private.class_word_plan(p_group uuid)
returns table (deck_id uuid, deck_name text, words_per_day integer, total_days integer, start_date date, day_no integer)
language sql stable security definer set search_path = ''
as $$
  select d.id, d.name, d.words_per_day::integer, d.total_days::integer, s.start_date,
         least(greatest((now() at time zone 'Asia/Ulaanbaatar')::date - s.start_date + 1, 1), d.total_days)::integer
  from public.groups g
  join public.courses c on c.id = g.course_id
  join public.vocab_decks d on d.id = c.vocab_deck_id and d.is_active
  cross join lateral (select greatest(g.start_date, d.starts_on) as start_date) s
  where g.id = p_group
$$;

-- Raises unless the caller works in the office or teaches (or covers) this class.
create function private.require_class_access(p_group uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
begin
  if p_group is null or not (private.is_staff() or private.teaches_group(p_group)) then
    raise exception 'You can only open your own classes' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function private.class_word_plan(uuid), private.require_class_access(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- The signed-in teacher's classes: their own, and those where they are covering a lesson (last week onwards).
-- ---------------------------------------------------------------------------
create function public.teacher_classes()
returns table (
  id uuid,
  code text,
  course_name text,
  program public.program_type,
  level public.cefr_level,
  status public.group_status,
  weekdays smallint[],
  start_time time,
  end_time time,
  start_date date,
  end_date date,
  room_name text,
  is_own boolean,
  students integer,
  lessons_done integer,
  lessons_total integer,
  next_lesson_id uuid,
  next_lesson_at timestamptz,
  unmarked_lessons integer,
  open_homework integer,
  to_review integer
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_teacher uuid := private.my_teacher_id();
begin
  if v_teacher is null then
    return;
  end if;
  return query
  select g.id, g.code, c.name, c.program, c.level, g.status, g.weekdays, g.start_time, g.end_time, g.start_date, g.end_date, r.name,
         coalesce(g.teacher_id = v_teacher, false),
         (select count(*)::integer from public.enrollments e where e.group_id = g.id and e.status = 'active'),
         l.done, l.total, n.id, n.starts_at, l.unmarked,
         (select count(*)::integer from public.homework h where h.group_id = g.id and h.due_at > now()),
         (select count(*)::integer from public.homework h join public.homework_submissions s on s.homework_id = h.id
          where h.group_id = g.id and s.status = 'submitted')
  from public.groups g
  join public.courses c on c.id = g.course_id
  left join public.rooms r on r.id = g.room_id
  cross join lateral (
    select count(*) filter (where s.ends_at <= now())::integer as done,
           count(*)::integer as total,
           count(*) filter (
             where s.teacher_id = v_teacher and s.ends_at <= now() and s.ends_at > now() - interval '30 days'
               and not exists (select 1 from public.attendance a where a.session_id = s.id)
           )::integer as unmarked
    from public.class_sessions s
    where s.group_id = g.id and s.status <> 'cancelled'
  ) l
  left join lateral (
    select s.id, s.starts_at
    from public.class_sessions s
    where s.group_id = g.id and s.teacher_id = v_teacher and s.status <> 'cancelled' and s.ends_at > now()
    order by s.starts_at
    limit 1
  ) n on true
  where g.status in ('planned', 'active')
    and (
      g.teacher_id = v_teacher
      or exists (
        select 1 from public.class_sessions s
        where s.group_id = g.id and s.teacher_id = v_teacher and s.status <> 'cancelled' and s.ends_at > now() - interval '7 days'
      )
    )
  order by coalesce(g.teacher_id = v_teacher, false) desc, n.starts_at nulls last, g.code;
end;
$$;

-- ---------------------------------------------------------------------------
-- One class: every current student's XP, attendance, homework and daily words.
-- ---------------------------------------------------------------------------
create function public.class_progress(p_group uuid)
returns table (
  student_id uuid,
  code text,
  first_name text,
  last_name text,
  level public.cefr_level,
  xp integer,
  xp_level integer,
  xp_week integer,
  lessons integer,
  attended integer,
  homework_set integer,
  homework_done integer,
  homework_late integer,
  homework_missing integer,
  homework_to_review integer,
  homework_percent numeric,
  words_known integer,
  words_today integer,
  word_streak integer,
  word_week boolean[]
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
begin
  perform private.require_class_access(p_group);
  return query
  with roster as (
    select e.student_id, e.enrolled_on from public.enrollments e where e.group_id = p_group and e.status = 'active'
  ),
  plan as (
    select * from private.class_word_plan(p_group)
  )
  select s.id, s.code, s.first_name, s.last_name, s.level,
         x.total, (select max(v.level)::integer from public.xp_levels v where v.min_xp <= greatest(x.total, 0)), x.week,
         a.lessons, a.attended,
         h.assigned, h.done, h.late, h.missing, h.to_review, h.percent,
         w.known, w.today, private.vocab_streak(s.id), d.week
  from roster r
  join public.students s on s.id = r.student_id
  cross join lateral (
    select coalesce(sum(e.points), 0)::integer as total,
           coalesce(sum(e.points) filter (where e.created_at > now() - interval '7 days'), 0)::integer as week
    from public.xp_events e
    where e.student_id = s.id
  ) x
  cross join lateral (
    select count(*)::integer as lessons, count(*) filter (where m.status in ('present', 'late'))::integer as attended
    from public.class_sessions c
    join public.attendance m on m.session_id = c.id and m.student_id = s.id
    where c.group_id = p_group
  ) a
  cross join lateral (
    -- Homework due after the student joined; "missing" only once the deadline has passed.
    select count(*)::integer as assigned,
           count(b.id)::integer as done,
           count(*) filter (where b.submitted_at > k.due_at)::integer as late,
           count(*) filter (where b.id is null and k.due_at <= now())::integer as missing,
           count(*) filter (where b.status = 'submitted')::integer as to_review,
           round(avg(b.score / nullif(k.max_score, 0) * 100)) as percent
    from public.homework k
    left join public.homework_submissions b on b.homework_id = k.id and b.student_id = s.id
    where k.group_id = p_group and (b.id is not null or k.due_at >= (r.enrolled_on::timestamp at time zone 'Asia/Ulaanbaatar'))
  ) h
  cross join lateral (
    select count(*)::integer as known, count(*) filter (where v.day_no = p.day_no)::integer as today
    from plan p
    join public.vocab_words v on v.deck_id = p.deck_id
    join public.vocab_progress g on g.word_id = v.id and g.student_id = s.id and g.known
  ) w
  cross join lateral (
    -- The last seven days, oldest first: did they finish a day of words?
    select array_agg(exists (select 1 from public.vocab_days v where v.student_id = s.id and v.completed_on = v_today - i) order by i desc) as week
    from generate_series(0, 6) i
  ) d
  order by s.last_name, s.first_name;
end;
$$;

-- The class's word plan (no row: the course has no daily words). days_loaded: days that already have words.
create function public.class_word_plan(p_group uuid)
returns table (deck_name text, words_per_day integer, total_days integer, start_date date, day_no integer, days_loaded integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_class_access(p_group);
  return query
  select p.deck_name, p.words_per_day, p.total_days, p.start_date, p.day_no,
         (select coalesce(max(v.day_no), 0)::integer from public.vocab_words v where v.deck_id = p.deck_id)
  from private.class_word_plan(p_group) p;
end;
$$;

-- One day's words with how many of the class know each, or are still learning it: what to go over in the lesson.
create function public.class_words(p_group uuid, p_day integer)
returns table (seq integer, word text, phonetic text, part_of_speech text, meaning text, example text, known integer, learning integer)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_class_access(p_group);
  return query
  select v.seq::integer, v.word, v.phonetic, v.part_of_speech, v.meaning, v.example,
         count(*) filter (where g.known)::integer, count(*) filter (where not g.known)::integer
  from private.class_word_plan(p_group) p
  join public.vocab_words v on v.deck_id = p.deck_id and v.day_no = p_day
  left join public.vocab_progress g on g.word_id = v.id
    and g.student_id in (select e.student_id from public.enrollments e where e.group_id = p_group and e.status = 'active')
  group by v.id
  order by v.seq;
end;
$$;

-- ---------------------------------------------------------------------------
-- Homework lists and the marking board
-- ---------------------------------------------------------------------------

-- One class's homework, or (without a class) everything in the signed-in teacher's own classes. Newest deadline first.
create function public.teacher_homework(p_group uuid default null)
returns table (
  id uuid,
  group_id uuid,
  group_code text,
  title text,
  skill public.homework_skill,
  due_at timestamptz,
  max_score numeric,
  created_at timestamptz,
  students integer,
  submitted integer,
  to_review integer
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_teacher uuid := private.my_teacher_id();
begin
  if p_group is not null then
    perform private.require_class_access(p_group);
  elsif v_teacher is null then
    return;
  end if;
  return query
  select h.id, h.group_id, g.code, h.title, h.skill, h.due_at, h.max_score, h.created_at,
         (select count(*)::integer from public.enrollments e
          where e.group_id = h.group_id and e.status = 'active' and h.due_at >= (e.enrolled_on::timestamp at time zone 'Asia/Ulaanbaatar')),
         b.total, b.waiting
  from public.homework h
  join public.groups g on g.id = h.group_id
  cross join lateral (
    select count(*)::integer as total, count(*) filter (where s.status = 'submitted')::integer as waiting
    from public.homework_submissions s where s.homework_id = h.id
  ) b
  where case when p_group is not null then h.group_id = p_group else g.teacher_id = v_teacher end
  order by h.due_at desc, h.created_at desc
  limit 300;
end;
$$;

-- One homework's students: those it was set for, with their hand-in and mark (submission_id is null: nothing handed in).
create function public.homework_board(p_homework uuid)
returns table (
  student_id uuid,
  code text,
  first_name text,
  last_name text,
  submission_id uuid,
  status public.submission_status,
  answer text,
  link_url text,
  submitted_at timestamptz,
  is_late boolean,
  score numeric,
  feedback text,
  reviewed_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_homework public.homework;
begin
  select h.* into v_homework from public.homework h where h.id = p_homework;
  perform private.require_class_access(v_homework.group_id);
  return query
  select s.id, s.code, s.first_name, s.last_name, b.id, b.status, b.answer, b.link_url, b.submitted_at,
         coalesce(b.submitted_at > v_homework.due_at, false), b.score, b.feedback, b.reviewed_at
  from public.students s
  left join public.homework_submissions b on b.homework_id = p_homework and b.student_id = s.id
  where b.id is not null
     or exists (
       select 1 from public.enrollments e
       where e.group_id = v_homework.group_id and e.student_id = s.id and e.status = 'active'
         and v_homework.due_at >= (e.enrolled_on::timestamp at time zone 'Asia/Ulaanbaatar')
     )
  order by (b.status = 'submitted') desc nulls last, (b.id is not null) desc, s.last_name, s.first_name;
end;
$$;

revoke execute on function
  public.teacher_classes(),
  public.class_progress(uuid),
  public.class_word_plan(uuid),
  public.class_words(uuid, integer),
  public.teacher_homework(uuid),
  public.homework_board(uuid)
from public, anon;

grant execute on function
  public.teacher_classes(),
  public.class_progress(uuid),
  public.class_word_plan(uuid),
  public.class_words(uuid, integer),
  public.teacher_homework(uuid),
  public.homework_board(uuid)
to authenticated;
