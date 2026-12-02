-- Read models and report functions. Everything here is SECURITY INVOKER, so the caller's RLS applies:
-- a teacher calling a report only aggregates the rows they can see.

-- ---------------------------------------------------------------------------
-- Views
-- ---------------------------------------------------------------------------
create view public.group_overview with (security_invoker = true) as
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
left join public.teachers t on t.id = g.teacher_id
left join public.rooms r on r.id = g.room_id
left join public.branches b on b.id = g.branch_id;

create view public.enrollment_balances with (security_invoker = true) as
select
  e.id as enrollment_id,
  e.student_id,
  e.group_id,
  e.status,
  e.enrolled_on,
  e.tuition,
  e.discount,
  e.tuition - e.discount as due,
  coalesce(p.paid, 0) as paid,
  e.tuition - e.discount - coalesce(p.paid, 0) as balance,
  p.last_paid_on
from public.enrollments e
left join (
  select enrollment_id, sum(amount) as paid, max(paid_on) as last_paid_on
  from public.payments
  group by enrollment_id
) p on p.enrollment_id = e.id;

create view public.student_balances with (security_invoker = true) as
select
  s.id as student_id,
  s.code,
  s.first_name,
  s.last_name,
  s.phone,
  s.guardian_phone,
  s.status,
  sum(b.due) as due,
  sum(b.paid) as paid,
  sum(b.balance) as balance,
  max(b.last_paid_on) as last_paid_on
from public.students s
join public.enrollment_balances b on b.student_id = s.id
where b.status <> 'transferred'
group by s.id;

-- One row per student for the directory: what they are studying now and what they owe.
create view public.student_directory with (security_invoker = true) as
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
  coalesce(array_agg(distinct c.program) filter (where e.status = 'active'), '{}') as programs,
  coalesce(array_agg(distinct g.code) filter (where e.status = 'active'), '{}') as active_groups,
  coalesce((select sum(greatest(b.balance, 0)) from public.enrollment_balances b where b.student_id = s.id and b.status <> 'transferred'), 0) as balance
from public.students s
left join public.enrollments e on e.student_id = s.id
left join public.groups g on g.id = e.group_id
left join public.courses c on c.id = g.course_id
group by s.id;

grant select on public.group_overview, public.enrollment_balances, public.student_balances, public.student_directory to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Scheduling
-- ---------------------------------------------------------------------------

-- Creates one class_session per matching weekday between the group's start and end dates. Idempotent.
create function public.generate_group_sessions(p_group_id uuid)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  g public.groups;
  inserted integer;
begin
  select * into g from public.groups where id = p_group_id;
  if not found then
    raise exception 'group % not found or not visible', p_group_id;
  end if;

  insert into public.class_sessions (group_id, teacher_id, room_id, starts_at, ends_at)
  select
    g.id,
    g.teacher_id,
    g.room_id,
    (d::date + g.start_time) at time zone 'Asia/Ulaanbaatar',
    (d::date + g.end_time) at time zone 'Asia/Ulaanbaatar'
  from generate_series(g.start_date, g.end_date, interval '1 day') as d
  where extract(isodow from d)::smallint = any (g.weekdays)
  on conflict (group_id, starts_at) do nothing;

  get diagnostics inserted = row_count;
  return inserted;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reports. Months and weeks are calendar periods in Asia/Ulaanbaatar.
-- A session counts as taught once it has ended and was not cancelled.
-- ---------------------------------------------------------------------------
create function public.dashboard_summary()
returns table (
  active_students bigint,
  new_students_month bigint,
  revenue_month numeric,
  revenue_prev_month numeric,
  outstanding numeric,
  attendance_rate numeric,
  teaching_hours_month numeric,
  active_groups bigint,
  open_leads bigint,
  sessions_today bigint
)
language sql stable security invoker set search_path = ''
as $$
  with bounds as (
    select
      date_trunc('month', now() at time zone 'Asia/Ulaanbaatar')::date as month_start,
      (date_trunc('month', now() at time zone 'Asia/Ulaanbaatar') - interval '1 month')::date as prev_month_start,
      (now() at time zone 'Asia/Ulaanbaatar')::date as today
  )
  select
    (select count(*) from public.students s where s.status = 'active'),
    (select count(*) from public.students s, bounds b where (s.created_at at time zone 'Asia/Ulaanbaatar')::date >= b.month_start),
    (select coalesce(sum(p.amount), 0) from public.payments p, bounds b where p.paid_on >= b.month_start),
    (select coalesce(sum(p.amount), 0) from public.payments p, bounds b where p.paid_on >= b.prev_month_start and p.paid_on < b.month_start),
    (select coalesce(sum(greatest(eb.balance, 0)), 0) from public.enrollment_balances eb where eb.status in ('active', 'completed')),
    (
      select round(100.0 * count(*) filter (where a.status in ('present', 'late')) / nullif(count(*), 0), 1)
      from public.attendance a
      join public.class_sessions cs on cs.id = a.session_id
      where cs.starts_at >= now() - interval '30 days'
    ),
    (
      select coalesce(round(sum(extract(epoch from cs.ends_at - cs.starts_at)) / 3600.0, 1), 0)
      from public.class_sessions cs, bounds b
      where cs.status <> 'cancelled' and cs.ends_at <= now() and (cs.starts_at at time zone 'Asia/Ulaanbaatar')::date >= b.month_start
    ),
    (select count(*) from public.groups g where g.status = 'active'),
    (select count(*) from public.leads l where l.stage not in ('enrolled', 'lost')),
    (
      select count(*) from public.class_sessions cs, bounds b
      where cs.status <> 'cancelled' and (cs.starts_at at time zone 'Asia/Ulaanbaatar')::date = b.today
    )
$$;

create function public.revenue_by_month(p_months integer default 12)
returns table (month date, revenue numeric, expenses numeric)
language sql stable security invoker set search_path = ''
as $$
  with months as (
    select (date_trunc('month', now() at time zone 'Asia/Ulaanbaatar') - make_interval(months => n))::date as month
    from generate_series(0, greatest(p_months, 1) - 1) as n
  )
  select
    m.month,
    coalesce((select sum(p.amount) from public.payments p where p.paid_on >= m.month and p.paid_on < m.month + interval '1 month'), 0),
    coalesce((select sum(e.amount) from public.expenses e where e.spent_on >= m.month and e.spent_on < m.month + interval '1 month'), 0)
  from months m
  order by m.month
$$;

create function public.revenue_by_program(p_from date, p_to date)
returns table (program public.program_type, revenue numeric)
language sql stable security invoker set search_path = ''
as $$
  select c.program, sum(p.amount)
  from public.payments p
  join public.enrollments e on e.id = p.enrollment_id
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  where p.paid_on between p_from and p_to
  group by c.program
  order by 2 desc
$$;

create function public.enrollments_by_month(p_months integer default 12)
returns table (month date, enrollments bigint, new_students bigint)
language sql stable security invoker set search_path = ''
as $$
  with months as (
    select (date_trunc('month', now() at time zone 'Asia/Ulaanbaatar') - make_interval(months => n))::date as month
    from generate_series(0, greatest(p_months, 1) - 1) as n
  )
  select
    m.month,
    (select count(*) from public.enrollments e where e.enrolled_on >= m.month and e.enrolled_on < m.month + interval '1 month'),
    (
      select count(*) from public.students s
      where (s.created_at at time zone 'Asia/Ulaanbaatar')::date >= m.month
        and (s.created_at at time zone 'Asia/Ulaanbaatar')::date < m.month + interval '1 month'
    )
  from months m
  order by m.month
$$;

create function public.attendance_by_week(p_weeks integer default 12)
returns table (week date, rate numeric, marked bigint)
language sql stable security invoker set search_path = ''
as $$
  with weeks as (
    select (date_trunc('week', now() at time zone 'Asia/Ulaanbaatar') - make_interval(weeks => n))::date as week
    from generate_series(0, greatest(p_weeks, 1) - 1) as n
  )
  select
    w.week,
    round(100.0 * count(a.session_id) filter (where a.status in ('present', 'late')) / nullif(count(a.session_id), 0), 1),
    count(a.session_id)
  from weeks w
  left join public.class_sessions cs
    on (cs.starts_at at time zone 'Asia/Ulaanbaatar')::date >= w.week
   and (cs.starts_at at time zone 'Asia/Ulaanbaatar')::date < w.week + 7
  left join public.attendance a on a.session_id = cs.id
  group by w.week
  order by w.week
$$;

create function public.teacher_hours(p_from date, p_to date)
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
      and (cs.starts_at at time zone 'Asia/Ulaanbaatar')::date between p_from and p_to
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

create function public.students_by_level()
returns table (level public.cefr_level, students bigint)
language sql stable security invoker set search_path = ''
as $$
  select s.level, count(*)
  from public.students s
  where s.status = 'active' and s.level is not null
  group by s.level
  order by s.level
$$;

create function public.students_by_program()
returns table (program public.program_type, students bigint)
language sql stable security invoker set search_path = ''
as $$
  select c.program, count(distinct e.student_id)
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  where e.status = 'active'
  group by c.program
  order by 2 desc
$$;

create function public.lead_funnel()
returns table (stage public.lead_stage, leads bigint)
language sql stable security invoker set search_path = ''
as $$
  select st.stage, count(l.id)
  from unnest(enum_range(null::public.lead_stage)) as st (stage)
  left join public.leads l on l.stage = st.stage
  group by st.stage
  order by st.stage
$$;

create function public.exam_progress(p_exam public.exam_type, p_months integer default 12)
returns table (month date, avg_overall numeric, results bigint)
language sql stable security invoker set search_path = ''
as $$
  with months as (
    select (date_trunc('month', now() at time zone 'Asia/Ulaanbaatar') - make_interval(months => n))::date as month
    from generate_series(0, greatest(p_months, 1) - 1) as n
  )
  select m.month, round(avg(r.overall), 2), count(r.id)
  from months m
  left join public.exam_results r
    on r.exam = p_exam and r.taken_on >= m.month and r.taken_on < m.month + interval '1 month'
  group by m.month
  order by m.month
$$;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated, service_role;
