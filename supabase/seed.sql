-- Demo data for EAM ERP: about 14 months of history around today, so every chart has something to show.
-- Run once on an empty database (pnpm db:seed). Login users are created separately by scripts/seed.mjs.

do $$
begin
  if exists (select 1 from public.courses) then
    raise exception 'Seed data already exists (public.courses is not empty)';
  end if;
end;
$$;

select setseed(0.42);

create function pg_temp.pick(a text[]) returns text language sql volatile as $$
  select a[1 + floor(random() * array_length(a, 1))::int]
$$;

create function pg_temp.round_to(v double precision, step double precision) returns numeric language sql immutable as $$
  select (round(v / step) * step)::numeric
$$;

-- ---------------------------------------------------------------------------
-- Branches and rooms
-- ---------------------------------------------------------------------------
insert into public.branches (name, address, phone) values
  ('Төв салбар (Баянгол)', 'Баянгол дүүрэг, Энхтайвны өргөн чөлөө', '7711-2010'),
  ('Сүхбаатар салбар', 'Сүхбаатар дүүрэг, Их сургуулийн гудамж', '7711-2011');

insert into public.rooms (branch_id, name, capacity)
select b.id, r.name, r.capacity
from public.branches b
join (values
  ('Төв салбар (Баянгол)', 'A-101', 14),
  ('Төв салбар (Баянгол)', 'A-102', 12),
  ('Төв салбар (Баянгол)', 'A-201', 16),
  ('Төв салбар (Баянгол)', 'Speaking lounge', 20),
  ('Төв салбар (Баянгол)', 'Kids room', 10),
  ('Сүхбаатар салбар', 'S-1', 12),
  ('Сүхбаатар салбар', 'S-2', 12),
  ('Сүхбаатар салбар', 'S-3', 16)
) as r (branch, name, capacity) on r.branch = b.name;

-- ---------------------------------------------------------------------------
-- Teachers and weekly shifts
-- ---------------------------------------------------------------------------
insert into public.teachers (full_name, phone, email, branch_id, specialties, hourly_rate, employment, color, hired_on)
select t.full_name, t.phone, t.email, b.id, t.specialties::public.program_type[], t.rate, t.employment::public.employment_type, t.color,
       (current_date - make_interval(months => t.months))::date
from (values
  ('Б. Анужин', '99110101', 'anujin@example.com', 'Төв салбар (Баянгол)', '{ielts,general}', 45000, 'full_time', '#2563eb', 40),
  ('Д. Тэмүүлэн', '99110102', 'temuulen@example.com', 'Төв салбар (Баянгол)', '{toefl,sat}', 50000, 'full_time', '#7c3aed', 52),
  ('Г. Номин', '99110103', 'nomin@example.com', 'Сүхбаатар салбар', '{general,kids}', 32000, 'part_time', '#db2777', 18),
  ('Э. Билгүүн', '99110104', 'bilguun@example.com', 'Төв салбар (Баянгол)', '{ielts,speaking}', 40000, 'full_time', '#0891b2', 30),
  ('С. Хулан', '99110105', 'khulan@example.com', 'Сүхбаатар салбар', '{general}', 30000, 'part_time', '#ea580c', 14),
  ('Ж. Мөнх-Эрдэнэ', '99110106', 'munkherdene@example.com', 'Төв салбар (Баянгол)', '{sat,gre_gmat}', 55000, 'full_time', '#16a34a', 60),
  ('Emily Carter', '99110107', 'emily@example.com', 'Төв салбар (Баянгол)', '{speaking,ielts}', 60000, 'part_time', '#ca8a04', 11),
  ('Т. Сарангэрэл', '99110108', 'sarangerel@example.com', 'Төв салбар (Баянгол)', '{kids,general}', 30000, 'full_time', '#e11d48', 26),
  ('Б. Ганзориг', '99110109', 'ganzorig@example.com', 'Сүхбаатар салбар', '{gre_gmat,toefl}', 52000, 'part_time', '#4f46e5', 20),
  ('Н. Энхжин', '99110110', 'enkhjin@example.com', 'Сүхбаатар салбар', '{ielts,general}', 38000, 'full_time', '#0d9488', 34)
) as t (full_name, phone, email, branch, specialties, rate, employment, color, months)
join public.branches b on b.name = t.branch;

-- Full-time: Mon-Fri 09:00-18:00 and Saturday morning. Part-time: three afternoons/evenings.
insert into public.teacher_shifts (teacher_id, weekday, start_time, end_time, branch_id)
select t.id, d, '09:00'::time, '18:00'::time, t.branch_id
from public.teachers t, generate_series(1, 5) d
where t.employment = 'full_time'
union all
select t.id, 6, '10:00', '14:00', t.branch_id
from public.teachers t
where t.employment = 'full_time'
union all
select t.id, d, '14:00', '21:00', t.branch_id
from public.teachers t, unnest('{2,4,6}'::int[]) d
where t.employment = 'part_time';

-- ---------------------------------------------------------------------------
-- Course catalogue
-- ---------------------------------------------------------------------------
insert into public.courses (code, name, program, level, description, total_sessions, session_minutes, price) values
  ('GE-A1', 'Ерөнхий англи хэл — Анхан (A1)', 'general', 'a1', 'Цагаан толгойноос эхлэн өдөр тутмын харилцаа.', 36, 90, 650000),
  ('GE-A2', 'Ерөнхий англи хэл — Суурь (A2)', 'general', 'a2', 'Энгийн харилцаа, үндсэн дүрэм.', 36, 90, 650000),
  ('GE-B1', 'Ерөнхий англи хэл — Дунд (B1)', 'general', 'b1', 'Бие даан харилцах түвшин.', 36, 90, 750000),
  ('GE-B2', 'Ерөнхий англи хэл — Ахисан дунд (B2)', 'general', 'b2', 'Чөлөөтэй ярих, академик унших.', 36, 90, 790000),
  ('GE-C1', 'Ерөнхий англи хэл — Гүнзгий (C1)', 'general', 'c1', 'Мэргэжлийн болон академик түвшин.', 36, 90, 850000),
  ('IELTS-F', 'IELTS Foundation (5.0–6.0)', 'ielts', 'b1', 'IELTS-ийн 4 чадварын суурь бэлтгэл.', 36, 120, 1200000),
  ('IELTS-I', 'IELTS Intensive (6.5+)', 'ielts', 'b2', 'Mock шалгалт, Writing засвартай эрчимжүүлсэн бэлтгэл.', 24, 120, 1450000),
  ('TOEFL', 'TOEFL iBT бэлтгэл', 'toefl', 'b2', 'Integrated болон Academic Discussion даалгаварууд.', 24, 120, 1500000),
  ('SAT', 'Digital SAT бэлтгэл', 'sat', 'b2', 'Math болон Reading & Writing, Bluebook дадлага.', 30, 120, 1900000),
  ('GRE', 'GRE / GMAT бэлтгэл', 'gre_gmat', 'c1', 'Quant, Verbal, Analytical Writing.', 20, 120, 2200000),
  ('KIDS', 'Kids English (7–12 нас)', 'kids', 'a1', 'Phonics, тоглоом, дуугаар суралцах.', 48, 60, 550000),
  ('SPEAK', 'Speaking Club', 'speaking', 'b1', 'Долоо хоног бүрийн сэдэвчилсэн ярианы клуб.', 12, 90, 250000);

-- ---------------------------------------------------------------------------
-- Groups: a new cohort of every course each two months, from about 13 months ago to 2 months ahead.
-- General English and IELTS run a daytime and an evening section.
-- ---------------------------------------------------------------------------
create temp table seed_courses as
select c.*, (row_number() over (order by c.code))::int - 1 as ci
from public.courses c;

insert into public.groups (code, course_id, teacher_id, room_id, branch_id, start_date, end_date, weekdays, start_time, end_time, capacity, status)
select
  c.code || '-' || to_char(x.start_date, 'YYMM') || case when sec = 2 then '-E' else '' end,
  c.id,
  null,
  null,
  br.id,
  x.start_date,
  x.end_date,
  x.weekdays,
  x.start_time,
  x.start_time + make_interval(mins => c.session_minutes),
  case c.program when 'gre_gmat' then 6 when 'sat' then 10 when 'toefl' then 10 when 'ielts' then 16 when 'kids' then 12
       when 'speaking' then 18 else 14 end,
  case
    when x.end_date < current_date then 'completed'
    when x.start_date <= current_date then 'active'
    else 'planned'
  end::public.group_status
from seed_courses c
cross join generate_series(-1, 6) as k
cross join lateral generate_series(1, case when c.program in ('general', 'ielts') then 2 else 1 end) as sec
cross join lateral (
  select
    s.start_date,
    s.weekdays,
    s.start_time,
    (s.start_date + (ceil(c.total_sessions::numeric / array_length(s.weekdays, 1)) * 7)::int - 1) as end_date
  from (
    select
      (date_trunc('month', current_date) - make_interval(months => k * 2 + (c.ci % 2)) + make_interval(days => (c.ci * 3) % 14))::date as start_date,
      case when c.program = 'kids' then '{6,7}'::smallint[] when c.program = 'speaking' then '{2,4}'::smallint[]
           when c.ci % 2 = 0 then '{1,3,5}'::smallint[] else '{2,4,6}'::smallint[] end as weekdays,
      case when sec = 2 then ('{18:00,19:30}'::time[])[1 + (c.ci + k + 7) % 2]
           else ('{08:00,10:00,12:00,14:00,16:00,17:00}'::time[])[1 + (c.ci + k + 7) % 6] end as start_time
  ) s
) x
cross join lateral (
  select b.id from public.branches b
  order by (b.name = 'Сүхбаатар салбар') = ((c.ci + k + sec + 7) % 3 = 0) desc
  limit 1
) br;

-- Teachers and rooms, assigned greedily in start order so nobody is double-booked: a teacher of the programme (or, failing
-- that, any teacher) and a room in the class's branch that are free on those weekdays and hours for the class's dates.
-- The kids room is for kids' classes only; the speaking lounge is preferred for the speaking club.
create function pg_temp.clashes(a public.groups, b public.groups) returns boolean language sql immutable as $$
  select a.id <> b.id
     and a.start_date <= b.end_date and b.start_date <= a.end_date
     and a.weekdays && b.weekdays
     and a.start_time < b.end_time and b.start_time < a.end_time
$$;

do $$
declare
  g public.groups;
  program public.program_type;
  chosen_teacher uuid;
  chosen_room uuid;
begin
  for g in select * from public.groups order by start_date, start_time, code loop
    select c.program into program from public.courses c where c.id = g.course_id;

    select t.id into chosen_teacher
    from public.teachers t
    where not exists (select 1 from public.groups o where o.teacher_id = t.id and pg_temp.clashes(o, g))
    order by (program = any (t.specialties)) desc, (select count(*) from public.groups o where o.teacher_id = t.id), md5(t.id::text || g.id::text)
    limit 1;

    select r.id into chosen_room
    from public.rooms r
    where r.branch_id = g.branch_id
      and (r.name <> 'Kids room' or program = 'kids')
      and not exists (select 1 from public.groups o where o.room_id = r.id and pg_temp.clashes(o, g))
    order by (program = 'kids' and r.name = 'Kids room') desc, (program = 'speaking' and r.name = 'Speaking lounge') desc,
             (r.capacity >= g.capacity) desc, md5(r.id::text || g.id::text)
    limit 1;

    -- Branch full at that hour: run the class at the other branch instead.
    if chosen_room is null then
      select r.id into chosen_room
      from public.rooms r
      where (r.name <> 'Kids room' or program = 'kids')
        and not exists (select 1 from public.groups o where o.room_id = r.id and pg_temp.clashes(o, g))
      order by (r.capacity >= g.capacity) desc, md5(r.id::text || g.id::text)
      limit 1;
    end if;

    update public.groups
    set teacher_id = chosen_teacher,
        room_id = chosen_room,
        branch_id = coalesce((select r.branch_id from public.rooms r where r.id = chosen_room), branch_id)
    where id = g.id;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Students and enrollments: one new student per seat, then some move on to another class
-- ---------------------------------------------------------------------------
create temp table seed_seats as
select
  gen_random_uuid() as student_id,
  g.id as group_id,
  g.start_date,
  g.status,
  c.program,
  c.level,
  c.price,
  seat,
  least(current_date - floor(random() * 25)::int, g.start_date - floor(random() * 21)::int) as signup_on
from public.groups g
join public.courses c on c.id = g.course_id
cross join lateral generate_series(
  1,
  greatest(3, (g.capacity * case when g.start_date > current_date + 30 then 0.1 + random() * 0.15 when g.status = 'planned' then 0.3 + random() * 0.3
                    else 0.55 + random() * 0.35 end)::int)
) as seat;

insert into public.students (
  id, first_name, last_name, phone, email, guardian_name, guardian_phone, birth_date, level, target_score, status, source, branch_id, created_at
)
select
  s.student_id,
  -- Adjacent string literals separated by a newline are one literal in SQL; the lists are split only to stay within 160 columns.
  pg_temp.pick('{Анужин,Тэмүүлэн,Номин,Билгүүн,Хулан,Мөнх-Эрдэнэ,Сарангэрэл,Ганзориг,Энхжин,Төгөлдөр,Гэрэлмаа,Оюунбилэг,Бат-Эрдэнэ,'
    'Ариунаа,Нандин-Эрдэнэ,Цэлмэг,Хонгорзул,Мишээл,Тэргэл,Солонго,Амин-Эрдэнэ,Итгэл,Мөнхзул,Түвшин,Уянга,Сондор,Хангай,Марал,'
    'Батзаяа,Анхбаяр,Индра,Ачит,Тэнгис,Бүжин,Энэрэл,Номуун,Дөлгөөн,Сувд,Хүслэн,Жавхлан,Мөнгөншагай,Сайнбаяр,Дэлгэрмаа,'
    'Отгонбаяр,Золзаяа,Эрдэнэбат,Ундрах,Ананд,Түмэн}'),
  pg_temp.pick('{Батболд,Ганбаатар,Дорж,Батсүх,Энхбаяр,Мөнхбат,Пүрэв,Цэрэн,Сүхбаатар,Нямдорж,Баатар,Очир,Лхагва,Даваа,Гантулга,'
    'Эрдэнэ,Төмөр,Баяр,Жаргал,Наран,Ганболд,Алтангэрэл,Болор,Цогт,Энхтөр,Батжаргал,Чулуун,Мягмар,Санжаа,Оюун}'),
  (array['99', '95', '88', '89', '80', '86'])[1 + floor(random() * 6)::int] || lpad(floor(random() * 1000000)::text, 6, '0'),
  case when random() < 0.5 then 'student' || row_number() over () || '@example.com' end,
  case when s.program in ('kids', 'sat') then pg_temp.pick('{Батболд,Ганбаатар,Энхбаяр,Оюунчимэг,Сарантуяа,Мөнхтуяа,Нарантуяа,Цэцэгмаа}') end,
  case when s.program in ('kids', 'sat') then '99' || lpad(floor(random() * 1000000)::text, 6, '0') end,
  (current_date - make_interval(years => case s.program when 'kids' then 7 + floor(random() * 6)::int when 'sat' then 15 + floor(random() * 3)::int
                                              else 17 + floor(random() * 18)::int end, days => floor(random() * 365)::int))::date,
  s.level,
  case s.program
    when 'ielts' then pg_temp.round_to((6 + random() * 1.5)::numeric, 0.5)
    when 'toefl' then pg_temp.round_to((85 + random() * 25)::numeric, 5)
    when 'sat' then pg_temp.round_to((1300 + random() * 250)::numeric, 10)
  end,
  'active',
  (array['facebook', 'facebook', 'facebook', 'instagram', 'instagram', 'referral', 'referral', 'walk_in', 'website', 'event', 'other'])[
    1 + floor(random() * 11)::int]::public.lead_source,
  (select g.branch_id from public.groups g where g.id = s.group_id),
  least(now(), s.signup_on::timestamp + interval '10 hours' + make_interval(mins => floor(random() * 480)::int))
from seed_seats s;

insert into public.enrollments (student_id, group_id, enrolled_on, tuition, discount, status)
select
  s.student_id,
  s.group_id,
  s.signup_on,
  s.price,
  case when r < 0.12 then pg_temp.round_to(s.price * 0.2, 1000) when r < 0.3 then pg_temp.round_to(s.price * 0.1, 1000) else 0 end,
  case
    when s.status = 'completed' then (case when random() < 0.07 then 'dropped' else 'completed' end)::public.enrollment_status
    when s.status = 'active' and random() < 0.05 then 'dropped'::public.enrollment_status
    else 'active'::public.enrollment_status
  end
from (select *, random() as r from seed_seats) s;

-- About a third of graduates continue straight into the next cohort of the same programme.
insert into public.enrollments (student_id, group_id, enrolled_on, tuition, discount, status)
select
  e.student_id,
  nxt.id,
  least(current_date - floor(random() * 20)::int, nxt.start_date - 3 - floor(random() * 10)::int),
  nxt.price,
  pg_temp.round_to(nxt.price * 0.1, 1000),
  case when nxt.status = 'completed' then 'completed' else 'active' end::public.enrollment_status
from public.enrollments e
join public.groups g on g.id = e.group_id
join public.courses c on c.id = g.course_id
cross join lateral (
  select g2.id, g2.start_date, g2.status, c2.price
  from public.groups g2
  join public.courses c2 on c2.id = g2.course_id
  where c2.program = c.program and g2.id <> g.id
    and g2.start_date between g.end_date - 10 and g.end_date + 45
    and g2.start_date <= current_date + 30
  order by md5(g2.id::text || e.student_id::text)
  limit 1
) nxt
where e.status = 'completed' and random() < 0.33
on conflict (student_id, group_id) do nothing;

update public.students s
set status = case
  when exists (select 1 from public.enrollments e where e.student_id = s.id and e.status = 'active') then 'active'
  when exists (select 1 from public.enrollments e where e.student_id = s.id and e.status = 'completed') then
    (case when random() < 0.12 then 'paused' else 'graduated' end)::public.student_status
  else 'dropped'
end::public.student_status;

-- ---------------------------------------------------------------------------
-- Payments: full, two instalments, or partial (which leaves a balance to chase)
-- ---------------------------------------------------------------------------
create temp table seed_plans as
select e.id as enrollment_id, e.student_id, e.enrolled_on, e.tuition - e.discount as due, e.status, g.start_date, random() as r
from public.enrollments e
join public.groups g on g.id = e.group_id;

insert into public.payments (enrollment_id, student_id, amount, method, paid_on)
select p.enrollment_id, p.student_id, x.amount, x.method::public.payment_method, x.paid_on
from seed_plans p
cross join lateral (
  select
    case
      when p.r < 0.5 or p.status = 'dropped' then p.due
      when p.r < 0.85 then pg_temp.round_to(p.due * 0.5, 1000)
      else pg_temp.round_to(p.due * (0.35 + random() * 0.25), 1000)
    end as amount,
    (array['qpay', 'qpay', 'qpay', 'qpay', 'transfer', 'transfer', 'transfer', 'card', 'card', 'cash'])[1 + floor(random() * 10)::int] as method,
    p.enrolled_on as paid_on
  union all
  select
    p.due - pg_temp.round_to(p.due * 0.5, 1000),
    (array['qpay', 'transfer', 'card', 'cash'])[1 + floor(random() * 4)::int],
    p.start_date + 28 + floor(random() * 10)::int
  where p.r >= 0.5 and p.r < 0.85 and p.status <> 'dropped'
) x
where x.amount > 0 and x.paid_on <= current_date and p.due > 0;

-- ---------------------------------------------------------------------------
-- Lessons, attendance, substitutions
-- ---------------------------------------------------------------------------
select public.generate_group_sessions(id) from public.groups;

create temp table seed_topics (program public.program_type, topics text[]);
insert into seed_topics values
  ('general', '{"Present Simple vs Continuous","Past tenses","Vocabulary: travel","Listening practice","Speaking: describing people",'
    '"Writing: informal email","Modal verbs","Conditionals","Reading skills","Review & quiz"}'),
  ('ielts', '{"Listening: Sections 3–4","Reading: True / False / Not Given","Writing Task 1: line graphs","Writing Task 2: opinion essay",'
    '"Speaking Part 2 cue cards","Speaking Part 3 discussion","Reading: matching headings","Full mock test","Vocabulary for Task 2",'
    '"Listening: map labelling"}'),
  ('toefl', '{"Integrated writing","Academic discussion","Reading: inference questions","Listening: lectures",'
    '"Speaking: independent task","Full practice test"}'),
  ('sat', '{"Algebra: linear equations","Advanced math","Problem solving & data analysis","Craft and structure",'
    '"Standard English conventions","Bluebook practice test"}'),
  ('gre_gmat', '{"Quant: arithmetic","Verbal: text completion","Analytical writing","Data insights","Mock test"}'),
  ('kids', '{"Phonics","Songs & games","Story time","Colours & numbers","Animals","My family"}'),
  ('speaking', '{"Debate: technology","Small talk","Job interviews","Travel stories","Movie club","Current events"}');

update public.class_sessions cs
set
  status = case when random() < 0.025 then 'cancelled' else 'completed' end::public.session_status,
  topic = (select t.topics[1 + floor(random() * array_length(t.topics, 1))::int]
           from seed_topics t join public.courses c on c.program = t.program join public.groups g on g.course_id = c.id
           where g.id = cs.group_id)
where cs.ends_at < now();

-- A few lessons were covered by another teacher of the same programme.
update public.class_sessions cs
set teacher_id = sub.id
from (
  select cs2.id as session_id, t.id
  from public.class_sessions cs2
  join public.groups g on g.id = cs2.group_id
  join public.courses c on c.id = g.course_id
  cross join lateral (
    select t.id from public.teachers t
    where c.program = any (t.specialties) and t.id <> g.teacher_id
    order by md5(t.id::text || cs2.id::text)
    limit 1
  ) t
  where cs2.status = 'completed' and random() < 0.03
) sub
where cs.id = sub.session_id;

-- Each student has their own reliability, so per-student attendance differs.
insert into public.attendance (session_id, student_id, status, marked_at)
select
  x.session_id,
  x.student_id,
  case
    when x.r < 0.80 then 'present'
    when x.r < 0.88 then 'late'
    when x.r < 0.96 then 'absent'
    else 'excused'
  end::public.attendance_status,
  x.ends_at
from (
  select cs.id as session_id, e.student_id, cs.ends_at,
         random() * (0.8 + 0.35 * (get_byte(decode(md5(e.student_id::text), 'hex'), 0) / 255.0)) as r
  from public.class_sessions cs
  join public.groups g on g.id = cs.group_id
  join public.enrollments e on e.group_id = cs.group_id
  where cs.status = 'completed'
    and cs.starts_at::date >= e.enrolled_on - 14
    and (e.status <> 'dropped' or cs.starts_at < g.start_date + ((g.end_date - g.start_date) * 0.4)::int)
) x;

-- ---------------------------------------------------------------------------
-- Extra paid hours (prep, meetings, cover)
-- ---------------------------------------------------------------------------
insert into public.teacher_work_logs (teacher_id, work_date, hours, kind, note)
select
  t.id,
  d::date,
  (array[1, 1.5, 2, 2, 3])[1 + floor(random() * 5)::int],
  (array['prep', 'prep', 'meeting', 'substitute', 'event'])[1 + floor(random() * 5)::int]::public.work_log_kind,
  null
from public.teachers t
cross join generate_series(current_date - 365, current_date, interval '1 day') d
where extract(isodow from d) < 6 and random() < 0.12;

-- ---------------------------------------------------------------------------
-- Exam results: placement and monthly mocks that improve over the course
-- ---------------------------------------------------------------------------
insert into public.exam_results (student_id, exam, taken_on, overall, listening, reading, writing, speaking, note)
select
  e.student_id,
  case c.program when 'ielts' then 'ielts_mock' when 'toefl' then 'toefl_mock' else 'sat_mock' end::public.exam_type,
  m.taken_on,
  x.overall,
  case when c.program = 'ielts' then least(9, pg_temp.round_to(x.overall + (random() - 0.4), 0.5)) end,
  case when c.program = 'ielts' then least(9, pg_temp.round_to(x.overall + (random() - 0.5), 0.5)) end,
  case when c.program = 'ielts' then least(9, pg_temp.round_to(x.overall - random() * 0.8, 0.5)) end,
  case when c.program = 'ielts' then least(9, pg_temp.round_to(x.overall + (random() - 0.5), 0.5)) end,
  null
from public.enrollments e
join public.groups g on g.id = e.group_id
join public.courses c on c.id = g.course_id
join public.students s on s.id = e.student_id
cross join lateral (
  select (g.start_date + n * 28)::date as taken_on, n
  from generate_series(0, ((least(g.end_date, current_date) - g.start_date) / 28)) n
) m
cross join lateral (
  select (case c.program
    when 'ielts' then least(9, pg_temp.round_to((coalesce(s.target_score, 6.5) - 1.5 + m.n * 0.35 + (random() - 0.5) * 0.6)::numeric, 0.5))
    when 'toefl' then least(120, round(coalesce(s.target_score, 95) - 22 + m.n * 6 + (random() - 0.5) * 8))
    else least(1600, pg_temp.round_to((coalesce(s.target_score, 1400) - 220 + m.n * 45 + (random() - 0.5) * 60)::numeric, 10))
  end)::numeric(5, 1) as overall
) x
where c.program in ('ielts', 'toefl', 'sat') and g.start_date <= current_date and e.status <> 'dropped';

insert into public.exam_results (student_id, exam, taken_on, overall, note)
select s.id, 'placement', s.created_at::date, round((20 + random() * 75)::numeric), 'Элсэлтийн түвшин тогтоох шалгалт'
from public.students s;

-- ---------------------------------------------------------------------------
-- Admissions pipeline (last 90 days)
-- ---------------------------------------------------------------------------
insert into public.leads (full_name, phone, email, source, interest, stage, placement_level, next_follow_up, note, created_at)
select
  pg_temp.pick('{Батболд,Ганбаатар,Дорж,Энхбаяр,Мөнхбат,Пүрэв,Цэрэн,Баатар,Очир,Лхагва}') || ' ' ||
    pg_temp.pick('{Анужин,Тэмүүлэн,Номин,Билгүүн,Хулан,Энхжин,Төгөлдөр,Гэрэлмаа,Ариунаа,Цэлмэг,Хонгорзул,Мишээл,Тэргэл,Солонго,Уянга,Марал}'),
  '9' || (array['9', '5', '1', '4'])[1 + floor(random() * 4)::int] || lpad(floor(random() * 1000000)::text, 6, '0'),
  case when random() < 0.4 then 'lead' || n || '@example.com' end,
  (array['facebook', 'facebook', 'facebook', 'instagram', 'instagram', 'referral', 'walk_in', 'website', 'event'])
    [1 + floor(random() * 9)::int]::public.lead_source,
  (array['ielts', 'ielts', 'ielts', 'general', 'general', 'toefl', 'sat', 'kids', 'speaking', 'gre_gmat'])
    [1 + floor(random() * 10)::int]::public.program_type,
  st.stage,
  case when st.stage in ('placement_test', 'trial', 'enrolled')
    then (array['a2', 'b1', 'b1', 'b2', 'b2', 'c1'])[1 + floor(random() * 6)::int]::public.cefr_level end,
  case when st.stage not in ('enrolled', 'lost') then current_date + floor(random() * 14)::int - 5 end,
  case st.stage when 'lost' then 'Үнийн санал тохироогүй' when 'trial' then 'Туршилтын хичээлд суусан' end,
  now() - make_interval(days => floor(random() * 90)::int, hours => floor(random() * 10)::int)
from generate_series(1, 84) n
cross join lateral (
  select (array['new', 'new', 'contacted', 'contacted', 'contacted', 'placement_test', 'placement_test', 'trial', 'enrolled', 'enrolled', 'lost', 'lost'])[
    1 + floor(random() * 12 + n * 0)::int]::public.lead_stage as stage
) st;

-- ---------------------------------------------------------------------------
-- Expenses: rent, payroll from taught hours, marketing, materials, utilities
-- ---------------------------------------------------------------------------
insert into public.expenses (branch_id, category, amount, spent_on, description)
select b.id, 'rent'::public.expense_category, case when b.name like 'Төв%' then 6500000 else 4200000 end, m::date + 2, 'Түрээс'
from public.branches b
cross join generate_series(date_trunc('month', current_date) - interval '13 months', date_trunc('month', current_date), interval '1 month') m
where m::date + 2 <= current_date
union all
select null, 'salary', 8000000, m::date + 24, 'Захиргааны ажилтнуудын цалин'
from generate_series(date_trunc('month', current_date) - interval '13 months', date_trunc('month', current_date), interval '1 month') m
where m::date + 24 <= current_date
union all
select null, 'salary', pg_temp.round_to(sum(extract(epoch from cs.ends_at - cs.starts_at) / 3600.0 * t.hourly_rate), 1000),
       (date_trunc('month', cs.starts_at) + interval '1 month')::date + 4, 'Багш нарын цагийн хөлс'
from public.class_sessions cs
join public.teachers t on t.id = cs.teacher_id
where cs.status = 'completed'
group by date_trunc('month', cs.starts_at)
having (date_trunc('month', cs.starts_at) + interval '1 month')::date + 4 <= current_date
union all
select null, x.category::public.expense_category, pg_temp.round_to((x.base * (0.7 + random() * 0.6))::numeric, 1000), m::date + 10, x.description
from generate_series(date_trunc('month', current_date) - interval '13 months', date_trunc('month', current_date), interval '1 month') m
cross join (values ('marketing', 2500000, 'Facebook, Instagram сурталчилгаа'), ('materials', 800000, 'Сурах бичиг, хэвлэл'),
                   ('utilities', 1100000, 'Цахилгаан, интернэт, дулаан')) as x (category, base, description)
where m::date + 10 <= current_date;

-- Every class has its stages; the demo ones have a single one, the whole course.
insert into public.class_stages (group_id, position, name, start_date, end_date, teacher_id)
select g.id, 1, left(c.name, 60), g.start_date, g.end_date, g.teacher_id
from public.groups g join public.courses c on c.id = g.course_id;
