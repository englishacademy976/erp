-- Faster read paths, found with EXPLAIN ANALYZE on the seeded project (1 353 students, 42 000 attendance marks).

-- student_directory computed each student's balance with a correlated subquery over enrollment_balances, which re-aggregated
-- every payment once per student: about 0.65 ms × 1 353 students ≈ 900 ms per list page. Aggregate once and join instead.
-- Same columns, same meaning (sum of positive balances, transferred enrolments excluded).
create or replace view public.student_directory with (security_invoker = true) as
with paid as (
  select enrollment_id, sum(amount) as paid
  from public.payments
  group by enrollment_id
),
balances as (
  select e.student_id, sum(greatest(e.tuition - e.discount - coalesce(p.paid, 0), 0)) as balance
  from public.enrollments e
  left join paid p on p.enrollment_id = e.id
  where e.status <> 'transferred'
  group by e.student_id
),
current_classes as (
  select e.student_id, array_agg(distinct c.program) as programs, array_agg(distinct g.code) as active_groups
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  where e.status = 'active'
  group by e.student_id
)
select
  s.id,
  s.code,
  s.first_name,
  s.last_name,
  s.phone,
  s.level,
  s.status,
  s.branch_id,
  s.created_at,
  coalesce(cc.programs, '{}') as programs,
  coalesce(cc.active_groups, '{}') as active_groups,
  coalesce(b.balance, 0) as balance
from public.students s
left join current_classes cc on cc.student_id = s.id
left join balances b on b.student_id = s.id;

-- attendance_by_week joined every week to every lesson through a computed date, so no index could help.
-- Filter lessons by a timestamp range first (uses class_sessions(starts_at)), then bucket by week.
create or replace function public.attendance_by_week(p_weeks integer default 12)
returns table (week date, rate numeric, marked bigint)
language sql stable security invoker set search_path = ''
as $$
  with weeks as (
    select (date_trunc('week', now() at time zone 'Asia/Ulaanbaatar') - make_interval(weeks => n))::date as week
    from generate_series(0, greatest(p_weeks, 1) - 1) as n
  ),
  marks as (
    select
      date_trunc('week', cs.starts_at at time zone 'Asia/Ulaanbaatar')::date as week,
      count(*) filter (where a.status in ('present', 'late')) as attended,
      count(*) as marked
    from public.class_sessions cs
    join public.attendance a on a.session_id = cs.id
    where cs.starts_at >= ((select min(w.week) from weeks w)::timestamp at time zone 'Asia/Ulaanbaatar')
    group by 1
  )
  select w.week, round(100.0 * m.attended / nullif(m.marked, 0), 1), coalesce(m.marked, 0)
  from weeks w
  left join marks m on m.week = w.week
  order by w.week
$$;

-- Same for teacher_hours: add a timestamp range the starts_at index can use; the date check stays for exact edges.
create or replace function public.teacher_hours(p_from date, p_to date)
returns table (
  teacher_id uuid,
  full_name text,
  color text,
  hourly_rate numeric,
  sessions bigint,
  teaching_hours numeric,
  extra_hours numeric,
  total_pay numeric
)
language sql stable security invoker set search_path = ''
as $$
  with taught as (
    select cs.teacher_id, count(*) as sessions, sum(extract(epoch from cs.ends_at - cs.starts_at)) / 3600.0 as hours
    from public.class_sessions cs
    where cs.status <> 'cancelled'
      and cs.ends_at <= now()
      and cs.starts_at >= (p_from::timestamp at time zone 'Asia/Ulaanbaatar')
      and cs.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Ulaanbaatar')
    group by cs.teacher_id
  ),
  extra as (
    select w.teacher_id, sum(w.hours) as hours
    from public.teacher_work_logs w
    where w.work_date between p_from and p_to
    group by w.teacher_id
  )
  select
    t.id,
    t.full_name,
    t.color,
    t.hourly_rate,
    coalesce(tg.sessions, 0),
    round(coalesce(tg.hours, 0), 1),
    round(coalesce(x.hours, 0), 1),
    round((coalesce(tg.hours, 0) + coalesce(x.hours, 0)) * t.hourly_rate, 0)
  from public.teachers t
  left join taught tg on tg.teacher_id = t.id
  left join extra x on x.teacher_id = t.id
  where t.is_active or tg.sessions is not null or x.hours is not null
  order by coalesce(tg.hours, 0) + coalesce(x.hours, 0) desc, t.full_name
$$;
