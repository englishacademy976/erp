-- The student's learning tools in the portal:
--   * daily words: a deck split into days (50 words a day), one new day opening each calendar day from the start of the
--     student's class (or the day the deck went live, whichever is later);
--   * homework: set by the class teacher (or the office) for a class, handed in and marked through the portal;
--   * requests to the training office: leave, a make-up lesson, a transfer, a pause, a certificate, a password reset;
--   * the course overview for the 6-month plan (dates, lessons held, target band) through portal_courses().
--
-- Same model as 20261203000700_portal: students have no policies on these tables and use only the portal_* functions
-- (SECURITY DEFINER), which act on the caller's own student record. Staff go through RLS: the office sees everything, a
-- teacher sees and manages the homework of their own classes and sees the leave and make-up requests of their students.
-- Marking homework and answering requests go through review_homework() and handle_student_request().

create type public.homework_skill as enum ('listening', 'reading', 'writing', 'speaking', 'vocabulary', 'grammar', 'other');
create type public.submission_status as enum ('submitted', 'reviewed');
create type public.request_kind as enum ('leave', 'makeup', 'transfer', 'pause', 'certificate', 'password_reset', 'other');
create type public.request_status as enum ('pending', 'approved', 'rejected', 'cancelled');

-- ---------------------------------------------------------------------------
-- Daily words
-- ---------------------------------------------------------------------------
create table public.vocab_decks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  words_per_day smallint not null default 50 check (words_per_day between 1 and 200),
  -- The plan's length in days (6 months is about 180). Days without words yet show as "not loaded".
  total_days smallint not null default 180 check (total_days between 1 and 400),
  -- Day 1 for a student is the later of their class start and this date, so a deck added mid-course starts at day 1.
  starts_on date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.vocab_words (
  id bigint generated always as identity primary key,
  deck_id uuid not null references public.vocab_decks (id) on delete cascade,
  day_no smallint not null check (day_no between 1 and 400),
  seq smallint not null check (seq between 1 and 200),
  word text not null check (length(word) between 1 and 80),
  phonetic text check (length(phonetic) <= 80),
  part_of_speech text check (length(part_of_speech) <= 20),
  meaning text not null check (length(meaning) between 1 and 200),
  example text check (length(example) <= 300),
  unique (deck_id, day_no, seq)
);

-- Which deck a course's students learn. Null: the course has no daily words.
alter table public.courses add column vocab_deck_id uuid references public.vocab_decks (id) on delete set null;
create index courses_vocab_deck_idx on public.courses (vocab_deck_id) where vocab_deck_id is not null;

-- A student's mark on one word: known, or still learning. Written only by portal_vocab_mark().
create table public.vocab_progress (
  student_id uuid not null references public.students (id) on delete cascade,
  word_id bigint not null references public.vocab_words (id) on delete cascade,
  known boolean not null,
  reviews smallint not null default 1 check (reviews >= 1),
  updated_at timestamptz not null default now(),
  primary key (student_id, word_id)
);
create index vocab_progress_word_idx on public.vocab_progress (word_id);

-- The first time every word of a day is known. completed_on is the Ulaanbaatar date, for streaks.
create table public.vocab_days (
  student_id uuid not null references public.students (id) on delete cascade,
  deck_id uuid not null references public.vocab_decks (id) on delete cascade,
  day_no smallint not null,
  completed_on date not null,
  completed_at timestamptz not null default now(),
  primary key (student_id, deck_id, day_no)
);
create index vocab_days_deck_idx on public.vocab_days (deck_id);
create index vocab_days_streak_idx on public.vocab_days (student_id, completed_on desc);

grant select, insert, update, delete on public.vocab_decks, public.vocab_words to authenticated, service_role;
grant select on public.vocab_progress, public.vocab_days to authenticated;
grant select, insert, update, delete on public.vocab_progress, public.vocab_days to service_role;
alter table public.vocab_decks enable row level security;
alter table public.vocab_words enable row level security;
alter table public.vocab_progress enable row level security;
alter table public.vocab_days enable row level security;

create policy vocab_decks_select on public.vocab_decks for select to authenticated using ((select private.is_employee()));
create policy vocab_decks_insert on public.vocab_decks for insert to authenticated with check ((select private.has_role('admin', 'manager')));
create policy vocab_decks_update on public.vocab_decks for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy vocab_decks_delete on public.vocab_decks for delete to authenticated using ((select private.has_role('admin')));

create policy vocab_words_select on public.vocab_words for select to authenticated using ((select private.is_employee()));
create policy vocab_words_insert on public.vocab_words for insert to authenticated with check ((select private.has_role('admin', 'manager')));
create policy vocab_words_update on public.vocab_words for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy vocab_words_delete on public.vocab_words for delete to authenticated using ((select private.has_role('admin', 'manager')));

create policy vocab_progress_select on public.vocab_progress for select to authenticated
  using ((select private.is_staff()) or private.teaches_student(student_id));
create policy vocab_days_select on public.vocab_days for select to authenticated
  using ((select private.is_staff()) or private.teaches_student(student_id));

-- The student's word plan: the deck of their most recently started current class whose course has one, and today's
-- day number (one new day per calendar day in Ulaanbaatar, capped at the deck's length).
create function private.vocab_plan(p_student uuid)
returns table (deck_id uuid, deck_name text, words_per_day integer, total_days integer, start_date date, day_no integer)
language sql stable security definer set search_path = ''
as $$
  select d.id, d.name, d.words_per_day::integer, d.total_days::integer, s.start_date,
         least(greatest((now() at time zone 'Asia/Ulaanbaatar')::date - s.start_date + 1, 1), d.total_days)::integer
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  join public.vocab_decks d on d.id = c.vocab_deck_id and d.is_active
  cross join lateral (select greatest(g.start_date, d.starts_on) as start_date) s
  where e.student_id = p_student and e.status = 'active' and g.status in ('planned', 'active')
  order by g.start_date desc, g.id
  limit 1
$$;

-- Days in a row (Ulaanbaatar dates) on which the student finished a day of words, ending today or yesterday.
create function private.vocab_streak(p_student uuid)
returns integer
language sql stable security definer set search_path = ''
as $$
  with d as (
    select distinct v.completed_on from public.vocab_days v where v.student_id = p_student
  ),
  runs as (
    -- Consecutive dates share completed_on + their position counted from the newest.
    select d.completed_on, d.completed_on + (row_number() over (order by d.completed_on desc))::integer as run_key from d
  ),
  latest as (
    select max(d.completed_on) as last_on from d
  )
  select coalesce((
    select count(*)::integer from runs, latest
    where runs.run_key = latest.last_on + 1 and latest.last_on >= (now() at time zone 'Asia/Ulaanbaatar')::date - 1
  ), 0)
$$;

revoke execute on function private.vocab_plan(uuid), private.vocab_streak(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Homework
-- ---------------------------------------------------------------------------
create table public.homework (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  title text not null check (length(title) between 2 and 160),
  instructions text check (length(instructions) <= 4000),
  skill public.homework_skill not null default 'other',
  resource_url text check (length(resource_url) <= 500 and resource_url ~ '^https://'),
  due_at timestamptz not null,
  max_score numeric(5, 1) check (max_score > 0 and max_score <= 1000),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index homework_group_due_idx on public.homework (group_id, due_at desc);
create index homework_created_by_idx on public.homework (created_by) where created_by is not null;

create table public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  homework_id uuid not null references public.homework (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  answer text check (length(answer) <= 20000),
  link_url text check (length(link_url) <= 500 and link_url ~ '^https://'),
  status public.submission_status not null default 'submitted',
  submitted_at timestamptz not null default now(),
  score numeric(5, 1) check (score >= 0),
  feedback text check (length(feedback) <= 4000),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  unique (homework_id, student_id),
  check (answer is not null or link_url is not null)
);
create index homework_submissions_student_idx on public.homework_submissions (student_id);
create index homework_submissions_reviewer_idx on public.homework_submissions (reviewed_by) where reviewed_by is not null;

-- Whoever writes the row is its author, and the timestamps are the database's.
create function private.stamp_homework()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
    new.created_at := now();
  else
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke execute on function private.stamp_homework() from public, anon, authenticated;
create trigger stamp_homework before insert or update on public.homework for each row execute function private.stamp_homework();
create trigger audit_row after insert or update or delete on public.homework for each row execute function private.audit_row('instructions');

create function private.teaches_homework(p_homework uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.homework h where h.id = p_homework and private.teaches_group(h.group_id))
$$;
revoke execute on function private.teaches_homework(uuid) from public, anon;
grant execute on function private.teaches_homework(uuid) to authenticated, service_role;

grant select, insert, update, delete on public.homework to authenticated, service_role;
grant select on public.homework_submissions to authenticated;
grant select, insert, update, delete on public.homework_submissions to service_role;
alter table public.homework enable row level security;
alter table public.homework_submissions enable row level security;

create policy homework_select on public.homework for select to authenticated
  using ((select private.is_staff()) or private.teaches_group(group_id));
create policy homework_insert on public.homework for insert to authenticated
  with check ((select private.has_role('admin', 'manager')) or private.teaches_group(group_id));
create policy homework_update on public.homework for update to authenticated
  using ((select private.has_role('admin', 'manager')) or private.teaches_group(group_id))
  with check ((select private.has_role('admin', 'manager')) or private.teaches_group(group_id));
create policy homework_delete on public.homework for delete to authenticated
  using ((select private.has_role('admin', 'manager')) or private.teaches_group(group_id));

create policy homework_submissions_select on public.homework_submissions for select to authenticated
  using ((select private.is_staff()) or private.teaches_homework(homework_id));

-- A teacher (of that class) or the office marks a hand-in: a score (within the homework's maximum) and/or feedback.
create function public.review_homework(p_submission uuid, p_score numeric, p_feedback text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_homework public.homework;
  v_feedback text := nullif(trim(coalesce(p_feedback, '')), '');
begin
  select h.* into v_homework
  from public.homework_submissions s join public.homework h on h.id = s.homework_id
  where s.id = p_submission;
  if v_homework.id is null then
    raise exception 'No such submission' using errcode = '22023';
  end if;
  if not (private.has_role('admin', 'manager') or private.teaches_group(v_homework.group_id)) then
    raise exception 'You can only mark the homework of your own classes' using errcode = '42501';
  end if;
  if p_score is null and v_feedback is null then
    raise exception 'Give a score or feedback' using errcode = '22023';
  end if;
  if p_score is not null and (p_score < 0 or (v_homework.max_score is not null and p_score > v_homework.max_score)) then
    raise exception 'The score is outside the allowed range' using errcode = '22023';
  end if;
  update public.homework_submissions
  set status = 'reviewed', score = p_score, feedback = v_feedback, reviewed_by = (select auth.uid()), reviewed_at = now()
  where id = p_submission;
end;
$$;

-- ---------------------------------------------------------------------------
-- Requests to the training office
-- ---------------------------------------------------------------------------
create table public.student_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  kind public.request_kind not null,
  date_from date,
  date_to date,
  details text not null check (length(details) between 3 and 2000),
  status public.request_status not null default 'pending',
  response text check (length(response) <= 2000),
  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  check (date_from is null or date_to is null or date_to >= date_from),
  check (kind <> 'leave' or (date_from is not null and date_to is not null))
);
create index student_requests_student_idx on public.student_requests (student_id, created_at desc);
create index student_requests_pending_idx on public.student_requests (created_at) where status = 'pending';
create index student_requests_handler_idx on public.student_requests (handled_by) where handled_by is not null;
-- The reason and the reply can be personal (illness, family), so the audit log records only that they changed.
create trigger audit_row after insert or update or delete on public.student_requests
  for each row execute function private.audit_row('details', 'response');

grant select on public.student_requests to authenticated;
grant select, insert, update, delete on public.student_requests to service_role;
alter table public.student_requests enable row level security;
-- The office sees every request; a teacher sees the leave and make-up requests of their own students.
create policy student_requests_select on public.student_requests for select to authenticated
  using ((select private.is_staff()) or (kind in ('leave', 'makeup') and private.teaches_student(student_id)));

-- The office approves or turns down a pending request. An approved leave marks the student's unmarked lessons in those
-- days as excused, so the teacher's register already shows it.
create function public.handle_student_request(p_id uuid, p_status public.request_status, p_response text)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_request public.student_requests;
begin
  if not private.has_role('admin', 'manager') then
    raise exception 'Only the training office answers requests' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'rejected') then
    raise exception 'Approve or reject the request' using errcode = '22023';
  end if;
  update public.student_requests
  set status = p_status, response = nullif(trim(coalesce(p_response, '')), ''), handled_by = (select auth.uid()), handled_at = now()
  where id = p_id and status = 'pending'
  returning * into v_request;
  if v_request.id is null then
    raise exception 'The request is not pending' using errcode = '22023';
  end if;

  if v_request.kind = 'leave' and p_status = 'approved' then
    insert into public.attendance (session_id, student_id, status, note)
    select s.id, v_request.student_id, 'excused', 'Чөлөөний хүсэлт зөвшөөрсөн'
    from public.enrollments e
    join public.class_sessions s on s.group_id = e.group_id
    where e.student_id = v_request.student_id and e.status = 'active' and s.status <> 'cancelled'
      and s.starts_at >= (v_request.date_from::timestamp at time zone 'Asia/Ulaanbaatar')
      and s.starts_at < ((v_request.date_to + 1)::timestamp at time zone 'Asia/Ulaanbaatar')
    on conflict (session_id, student_id) do nothing;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- XP and badges for the new activities
-- ---------------------------------------------------------------------------
insert into public.xp_sources (code, label, points) values
  ('vocab_day', 'Өдрийн үгээ цээжилсэн', 15),
  ('vocab_streak_7', '7 өдөр дараалан үг цээжилсэн', 50),
  ('homework_submitted', 'Даалгавраа хугацаандаа илгээсэн', 10);

insert into public.badges (code, name, description, icon) values
  ('words_first_day', 'Эхний 50 үг', 'Эхний өдрийн үгээ бүгдийг цээжилсэн', 'book-open'),
  ('words_500', 'Үгийн сан 500', '500 үг цээжилсэн', 'library'),
  ('words_streak_7', 'Долоо хоног', '7 өдөр дараалан үгээ цээжилсэн', 'calendar-days'),
  ('homework_10', 'Хариуцлагатай', '10 даалгавар хугацаандаа илгээсэн', 'clipboard-check');

create or replace function private.evaluate_badges(p_student uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_total integer;
  v_lessons integer;
  v_homework integer;
  v_words integer;
begin
  select coalesce(sum(points), 0),
         count(*) filter (where source in ('attendance_present', 'attendance_late')),
         count(*) filter (where source = 'homework_submitted')
  into v_total, v_lessons, v_homework
  from public.xp_events where student_id = p_student;
  select count(*) into v_words from public.vocab_progress where student_id = p_student and known;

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
    ('profile_done', exists (select 1 from public.xp_events where student_id = p_student and source = 'profile_completed')),
    ('words_first_day', exists (select 1 from public.xp_events where student_id = p_student and source = 'vocab_day')),
    ('words_500', v_words >= 500),
    ('words_streak_7', exists (select 1 from public.xp_events where student_id = p_student and source = 'vocab_streak_7')),
    ('homework_10', v_homework >= 10)
  ) as b(code, earned)
  where b.earned
  on conflict do nothing;
end;
$$;

-- ---------------------------------------------------------------------------
-- Portal: daily words
-- ---------------------------------------------------------------------------

-- The plan, today's day number, the streak and totals. No row: the student's courses have no daily words.
create function public.portal_vocab_plan()
returns table (
  deck_name text,
  words_per_day integer,
  total_days integer,
  start_date date,
  day_no integer,
  streak integer,
  days_done integer,
  words_known integer
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    return;
  end if;
  return query
  select p.deck_name, p.words_per_day, p.total_days, p.start_date, p.day_no,
         private.vocab_streak(v_student),
         (select count(*)::integer from public.vocab_days v where v.student_id = v_student and v.deck_id = p.deck_id),
         (select count(*)::integer from public.vocab_progress vp join public.vocab_words w on w.id = vp.word_id
          where vp.student_id = v_student and vp.known and w.deck_id = p.deck_id)
  from private.vocab_plan(v_student) p;
end;
$$;

-- Every open day, newest first: how many words it has, how many the student knows, and when it was finished.
create function public.portal_vocab_days()
returns table (day_no integer, total integer, known integer, completed_on date)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    return;
  end if;
  return query
  select d.n, coalesce(c.total, 0), coalesce(c.known, 0), v.completed_on
  from private.vocab_plan(v_student) p
  cross join lateral generate_series(1, p.day_no) as d(n)
  left join lateral (
    select count(*)::integer as total, count(*) filter (where vp.known)::integer as known
    from public.vocab_words w
    left join public.vocab_progress vp on vp.word_id = w.id and vp.student_id = v_student
    where w.deck_id = p.deck_id and w.day_no = d.n
  ) c on true
  left join public.vocab_days v on v.student_id = v_student and v.deck_id = p.deck_id and v.day_no = d.n
  order by d.n desc;
end;
$$;

-- One open day's words with the student's mark (known is null for a word not studied yet).
create function public.portal_vocab_words(p_day integer)
returns table (
  word_id bigint,
  seq integer,
  word text,
  phonetic text,
  part_of_speech text,
  meaning text,
  example text,
  known boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_plan record;
begin
  if v_student is null then
    raise exception 'Only a student has daily words' using errcode = '42501';
  end if;
  select * into v_plan from private.vocab_plan(v_student);
  if v_plan.deck_id is null or p_day is null or p_day < 1 or p_day > v_plan.day_no then
    raise exception 'That day is not open yet' using errcode = '22023';
  end if;
  return query
  select w.id, w.seq::integer, w.word, w.phonetic, w.part_of_speech, w.meaning, w.example, vp.known
  from public.vocab_words w
  left join public.vocab_progress vp on vp.word_id = w.id and vp.student_id = v_student
  where w.deck_id = v_plan.deck_id and w.day_no = p_day
  order by w.seq;
end;
$$;

-- Marks one word known or still learning. The first time all of a day's words are known, the day counts as finished:
-- +15 XP, and +50 XP on every 7th day in a row. A future day cannot be marked, so XP cannot be collected ahead.
create function public.portal_vocab_mark(p_word bigint, p_known boolean)
returns table (day_no integer, known integer, total integer, completed boolean, just_completed boolean, streak integer)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_plan record;
  v_day smallint;
  v_known integer;
  v_total integer;
  v_just boolean := false;
  v_streak integer;
  v_today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
begin
  if v_student is null then
    raise exception 'Only a student has daily words' using errcode = '42501';
  end if;
  select * into v_plan from private.vocab_plan(v_student);
  select w.day_no into v_day from public.vocab_words w where w.id = p_word and w.deck_id = v_plan.deck_id;
  if v_day is null or v_day > v_plan.day_no then
    raise exception 'That word is not in your open days' using errcode = '22023';
  end if;

  insert into public.vocab_progress as vp (student_id, word_id, known)
  values (v_student, p_word, coalesce(p_known, false))
  on conflict (student_id, word_id) do update
  set known = excluded.known, reviews = least(vp.reviews + 1, 30000), updated_at = now();

  select count(*) filter (where vp.known)::integer, count(*)::integer into v_known, v_total
  from public.vocab_words w
  left join public.vocab_progress vp on vp.word_id = w.id and vp.student_id = v_student
  where w.deck_id = v_plan.deck_id and w.day_no = v_day;

  if v_known = v_total then
    insert into public.vocab_days (student_id, deck_id, day_no, completed_on)
    values (v_student, v_plan.deck_id, v_day, v_today)
    on conflict do nothing;
    v_just := found;
    if v_just then
      insert into public.xp_events (student_id, source, ref_id, points)
      select v_student, 'vocab_day', v_plan.deck_id::text || ':' || v_day, x.points from public.xp_sources x where x.code = 'vocab_day'
      on conflict do nothing;
    end if;
  end if;

  v_streak := private.vocab_streak(v_student);
  if v_just and v_streak > 0 and v_streak % 7 = 0 then
    insert into public.xp_events (student_id, source, ref_id, points)
    select v_student, 'vocab_streak_7', v_today::text, x.points from public.xp_sources x where x.code = 'vocab_streak_7'
    on conflict do nothing;
  end if;

  return query select v_day::integer, v_known, v_total, v_known = v_total, v_just, v_streak;
end;
$$;

-- ---------------------------------------------------------------------------
-- Portal: homework
-- ---------------------------------------------------------------------------

-- The homework of the student's classes, set for a date after they joined, newest due date first.
create function public.portal_homework()
returns table (
  id uuid,
  group_code text,
  course_name text,
  teacher_name text,
  title text,
  skill public.homework_skill,
  due_at timestamptz,
  max_score numeric,
  created_at timestamptz,
  status public.submission_status,
  submitted_at timestamptz,
  score numeric
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    return;
  end if;
  return query
  select h.id, g.code, c.name, t.full_name, h.title, h.skill, h.due_at, h.max_score, h.created_at, s.status, s.submitted_at, s.score
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  join public.homework h on h.group_id = g.id
  left join public.teachers t on t.id = g.teacher_id
  left join public.homework_submissions s on s.homework_id = h.id and s.student_id = e.student_id
  where e.student_id = v_student and e.status in ('active', 'completed')
    and h.due_at >= (e.enrolled_on::timestamp at time zone 'Asia/Ulaanbaatar')
  order by h.due_at desc
  limit 300;
end;
$$;

-- One homework with the student's own hand-in and the teacher's marking.
create function public.portal_homework_item(p_id uuid)
returns table (
  id uuid,
  group_code text,
  course_name text,
  teacher_name text,
  title text,
  instructions text,
  skill public.homework_skill,
  resource_url text,
  due_at timestamptz,
  max_score numeric,
  created_at timestamptz,
  status public.submission_status,
  answer text,
  link_url text,
  submitted_at timestamptz,
  score numeric,
  feedback text,
  reviewed_at timestamptz,
  can_submit boolean
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    raise exception 'Only a student has homework' using errcode = '42501';
  end if;
  return query
  select h.id, g.code, c.name, t.full_name, h.title, h.instructions, h.skill, h.resource_url, h.due_at, h.max_score, h.created_at,
         s.status, s.answer, s.link_url, s.submitted_at, s.score, s.feedback, s.reviewed_at,
         e.status = 'active' and s.status is distinct from 'reviewed'
  from public.homework h
  join public.enrollments e on e.group_id = h.group_id and e.student_id = v_student and e.status in ('active', 'completed')
  join public.groups g on g.id = h.group_id
  join public.courses c on c.id = g.course_id
  left join public.teachers t on t.id = g.teacher_id
  left join public.homework_submissions s on s.homework_id = h.id and s.student_id = v_student
  where h.id = p_id;
end;
$$;

-- Hands in (or replaces, until it is marked) the student's answer: text, a https link (Google Docs, a recording), or both.
-- On time gives +10 XP once. Returns whether it was on time.
create function public.portal_submit_homework(p_id uuid, p_answer text, p_link text)
returns boolean
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_due timestamptz;
  v_answer text := nullif(trim(coalesce(p_answer, '')), '');
  v_link text := nullif(trim(coalesce(p_link, '')), '');
  v_on_time boolean;
begin
  if v_student is null then
    raise exception 'Only a student can hand in homework' using errcode = '42501';
  end if;
  select h.due_at into v_due
  from public.homework h
  join public.enrollments e on e.group_id = h.group_id and e.student_id = v_student and e.status = 'active'
  where h.id = p_id;
  if v_due is null then
    raise exception 'Not your homework' using errcode = '42501';
  end if;
  if v_answer is null and v_link is null then
    raise exception 'Write an answer or add a link' using errcode = '22023';
  end if;
  if v_link is not null and (v_link !~ '^https://' or length(v_link) > 500) then
    raise exception 'The link must start with https://' using errcode = '22023';
  end if;

  insert into public.homework_submissions as s (homework_id, student_id, answer, link_url)
  values (p_id, v_student, v_answer, v_link)
  on conflict (homework_id, student_id) do update
  set answer = excluded.answer, link_url = excluded.link_url, submitted_at = now()
  where s.status = 'submitted';
  if not found then
    raise exception 'This homework has already been marked' using errcode = '22023';
  end if;

  v_on_time := now() <= v_due;
  if v_on_time then
    insert into public.xp_events (student_id, source, ref_id, points)
    select v_student, 'homework_submitted', p_id::text, x.points from public.xp_sources x where x.code = 'homework_submitted'
    on conflict do nothing;
  end if;
  return v_on_time;
end;
$$;

-- ---------------------------------------------------------------------------
-- Portal: requests
-- ---------------------------------------------------------------------------
create function public.portal_requests()
returns table (
  id uuid,
  kind public.request_kind,
  date_from date,
  date_to date,
  details text,
  status public.request_status,
  response text,
  created_at timestamptz,
  handled_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    return;
  end if;
  return query
  select r.id, r.kind, r.date_from, r.date_to, r.details, r.status, r.response, r.created_at, r.handled_at
  from public.student_requests r
  where r.student_id = v_student
  order by r.created_at desc
  limit 100;
end;
$$;

-- A new request. Leave needs both dates (from at most 14 days ago, at most 31 days long); a make-up lesson or a pause
-- needs a start date. At most 5 pending requests at a time. Password resets come from the sign-in page, not from here.
create function public.portal_create_request(p_kind public.request_kind, p_from date, p_to date, p_details text)
returns uuid
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
  v_today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
  v_details text := trim(coalesce(p_details, ''));
  v_id uuid;
begin
  if v_student is null then
    raise exception 'Only a student can send a request' using errcode = '42501';
  end if;
  if p_kind is null or p_kind = 'password_reset' then
    raise exception 'Choose what the request is about' using errcode = '22023';
  end if;
  if length(v_details) not between 3 and 2000 then
    raise exception 'Describe the request in 3 to 2000 characters' using errcode = '22023';
  end if;
  if p_kind in ('leave', 'makeup', 'pause') and p_from is null then
    raise exception 'Choose a start date' using errcode = '22023';
  end if;
  if p_kind = 'leave' then
    if p_to is null or p_to < p_from then
      raise exception 'The end date must be on or after the start date' using errcode = '22023';
    end if;
    if p_from < v_today - 14 or p_from > v_today + 120 or p_to - p_from > 30 then
      raise exception 'Leave starts at most 14 days ago and lasts at most 31 days' using errcode = '22023';
    end if;
  end if;
  if p_from is not null and p_to is not null and p_to < p_from then
    raise exception 'The end date must be on or after the start date' using errcode = '22023';
  end if;
  if (select count(*) from public.student_requests r where r.student_id = v_student and r.status = 'pending') >= 5 then
    raise exception 'You already have 5 pending requests' using errcode = '22023';
  end if;

  insert into public.student_requests (student_id, kind, date_from, date_to, details)
  values (v_student, p_kind, p_from, case when p_kind in ('leave', 'pause') then p_to end, v_details)
  returning student_requests.id into v_id;
  return v_id;
end;
$$;

create function public.portal_cancel_request(p_id uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    raise exception 'Only a student can cancel a request' using errcode = '42501';
  end if;
  update public.student_requests set status = 'cancelled'
  where id = p_id and student_id = v_student and status = 'pending';
  if not found then
    raise exception 'Only a pending request of yours can be cancelled' using errcode = '22023';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Portal: the student's courses (the 6-month plan)
-- ---------------------------------------------------------------------------
create function public.portal_courses()
returns table (
  group_code text,
  course_name text,
  program public.program_type,
  level public.cefr_level,
  teacher_name text,
  start_date date,
  end_date date,
  weekdays smallint[],
  start_time time,
  end_time time,
  enrollment_status public.enrollment_status,
  lessons_total integer,
  lessons_done integer
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    return;
  end if;
  return query
  select g.code, c.name, c.program, c.level, t.full_name, g.start_date, g.end_date, g.weekdays, g.start_time, g.end_time, e.status,
         (select count(*)::integer from public.class_sessions s where s.group_id = g.id and s.status <> 'cancelled'),
         (select count(*)::integer from public.class_sessions s where s.group_id = g.id and s.status <> 'cancelled' and s.starts_at <= now())
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  left join public.teachers t on t.id = g.teacher_id
  where e.student_id = v_student and e.status in ('active', 'completed')
  order by (e.status = 'active') desc, g.start_date desc;
end;
$$;

-- ---------------------------------------------------------------------------
-- Privileges: the portal functions for signed-in users (each checks the caller), nothing for anonymous visitors.
-- ---------------------------------------------------------------------------
revoke execute on function
  public.portal_vocab_plan(),
  public.portal_vocab_days(),
  public.portal_vocab_words(integer),
  public.portal_vocab_mark(bigint, boolean),
  public.portal_homework(),
  public.portal_homework_item(uuid),
  public.portal_submit_homework(uuid, text, text),
  public.portal_requests(),
  public.portal_create_request(public.request_kind, date, date, text),
  public.portal_cancel_request(uuid),
  public.portal_courses(),
  public.review_homework(uuid, numeric, text),
  public.handle_student_request(uuid, public.request_status, text)
from public, anon;

grant execute on function
  public.portal_vocab_plan(),
  public.portal_vocab_days(),
  public.portal_vocab_words(integer),
  public.portal_vocab_mark(bigint, boolean),
  public.portal_homework(),
  public.portal_homework_item(uuid),
  public.portal_submit_homework(uuid, text, text),
  public.portal_requests(),
  public.portal_create_request(public.request_kind, date, date, text),
  public.portal_cancel_request(uuid),
  public.portal_courses(),
  public.review_homework(uuid, numeric, text),
  public.handle_student_request(uuid, public.request_status, text)
to authenticated;
