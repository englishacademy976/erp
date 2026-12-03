-- Figures for the director's dashboard: every key number for a period, the same for the period just before (for the
-- change arrows), month-by-month series (for the small charts) and a breakdown per branch.
--
-- All SECURITY INVOKER: they run under the caller's row-level security, so the director (who inherits admin) sees the
-- whole academy, and anyone else who calls them through the API only gets figures from rows they could read anyway.

create function private.period_kpis(p_from date, p_to date, p_branch uuid default null)
returns table (
  revenue numeric,
  expenses numeric,
  outstanding numeric,
  collection_rate numeric,
  active_students integer,
  new_students integer,
  new_enrollments integer,
  attendance_rate numeric,
  fill_rate numeric,
  teaching_hours numeric,
  payroll numeric,
  leads integer,
  lead_conversion numeric,
  ielts_average numeric
)
language sql stable security invoker set search_path = ''
as $$
  with
  bounds as (
    select (p_from::timestamp at time zone 'Asia/Ulaanbaatar') as t0, ((p_to + 1)::timestamp at time zone 'Asia/Ulaanbaatar') as t1
  ),
  paid as (
    select coalesce(sum(p.amount), 0) as revenue
    from public.payments p
    join public.enrollments e on e.id = p.enrollment_id
    join public.groups g on g.id = e.group_id
    where p.paid_on between p_from and p_to and (p_branch is null or g.branch_id = p_branch)
  ),
  spent as (
    select coalesce(sum(x.amount), 0) as expenses
    from public.expenses x
    where x.spent_on between p_from and p_to and (p_branch is null or x.branch_id = p_branch)
  ),
  -- Per enrollment: what is owed and what was paid by the end of the period.
  ledger as (
    select e.id, e.student_id, g.start_date, g.end_date, (e.tuition - e.discount) as due, coalesce(sum(p.amount), 0) as paid
    from public.enrollments e
    join public.groups g on g.id = e.group_id
    left join public.payments p on p.enrollment_id = e.id and p.paid_on <= p_to
    where e.enrolled_on <= p_to and e.status in ('active', 'completed') and (p_branch is null or g.branch_id = p_branch)
    group by e.id, e.student_id, g.start_date, g.end_date, e.tuition, e.discount
  ),
  balance as (
    select
      coalesce(sum(greatest(l.due - l.paid, 0)), 0) as outstanding,
      -- Collection for classes running in the period: paid out of what is due.
      case when sum(l.due) filter (where l.end_date >= p_from and l.start_date <= p_to) > 0
        then round(100 * sum(least(l.paid, l.due)) filter (where l.end_date >= p_from and l.start_date <= p_to)
                   / sum(l.due) filter (where l.end_date >= p_from and l.start_date <= p_to), 1)
      end as collection_rate,
      count(distinct l.student_id) filter (where l.start_date <= p_to and l.end_date >= p_to)::integer as active_students
    from ledger l
  ),
  joined as (
    select
      (select count(*)::integer from public.students s
        where s.created_at >= (select t0 from bounds) and s.created_at < (select t1 from bounds) and (p_branch is null or s.branch_id = p_branch)) as new_students,
      (select count(*)::integer from public.enrollments e join public.groups g on g.id = e.group_id
        where e.enrolled_on between p_from and p_to and (p_branch is null or g.branch_id = p_branch)) as new_enrollments
  ),
  attended as (
    select case when count(*) filter (where a.status <> 'excused') > 0
      then round(100.0 * count(*) filter (where a.status in ('present', 'late')) / count(*) filter (where a.status <> 'excused'), 1)
    end as attendance_rate
    from public.attendance a
    join public.class_sessions s on s.id = a.session_id
    join public.groups g on g.id = s.group_id
    where s.starts_at >= (select t0 from bounds) and s.starts_at < (select t1 from bounds) and (p_branch is null or g.branch_id = p_branch)
  ),
  filled as (
    select case when sum(g.capacity) > 0 then round(100.0 * sum(coalesce(n.enrolled, 0)) / sum(g.capacity), 1) end as fill_rate
    from public.groups g
    left join lateral (select count(*) as enrolled from public.enrollments e where e.group_id = g.id and e.status = 'active') n on true
    where g.start_date <= p_to and g.end_date >= p_to and g.status <> 'cancelled' and (p_branch is null or g.branch_id = p_branch)
  ),
  taught as (
    select coalesce(sum(h.teaching_hours), 0) as teaching_hours, coalesce(sum(h.total_pay), 0) as payroll
    from public.teacher_hours(p_from, p_to) h
    join public.teachers t on t.id = h.teacher_id
    where p_branch is null or t.branch_id = p_branch
  ),
  admissions as (
    select count(*)::integer as leads,
           case when count(*) > 0 then round(100.0 * count(*) filter (where l.stage = 'enrolled') / count(*), 1) end as lead_conversion
    from public.leads l
    where l.created_at >= (select t0 from bounds) and l.created_at < (select t1 from bounds)
  ),
  exams as (
    select round(avg(r.overall), 2) as ielts_average
    from public.exam_results r
    join public.students s on s.id = r.student_id
    where r.exam = 'ielts_mock' and r.taken_on between p_from and p_to and (p_branch is null or s.branch_id = p_branch)
  )
  select paid.revenue, spent.expenses, balance.outstanding, balance.collection_rate, balance.active_students,
         joined.new_students, joined.new_enrollments, attended.attendance_rate, filled.fill_rate,
         taught.teaching_hours, taught.payroll, admissions.leads, admissions.lead_conversion, exams.ielts_average
  from paid, spent, balance, joined, attended, filled, taught, admissions, exams
$$;

-- Each figure for the period and for a comparison period (for "this month so far": the same days of last month).
create function public.director_kpis(p_from date, p_to date, p_prev_from date, p_prev_to date, p_branch uuid default null)
returns table (metric text, current_value numeric, previous_value numeric)
language sql stable security invoker set search_path = ''
as $$
  select m.metric, m.current_value, m.previous_value
  from private.period_kpis(p_from, p_to, p_branch) c,
       private.period_kpis(p_prev_from, p_prev_to, p_branch) p,
       lateral (values
         ('revenue', c.revenue, p.revenue),
         ('expenses', c.expenses, p.expenses),
         ('profit', c.revenue - c.expenses, p.revenue - p.expenses),
         ('outstanding', c.outstanding, p.outstanding),
         ('collection_rate', c.collection_rate, p.collection_rate),
         ('active_students', c.active_students::numeric, p.active_students::numeric),
         ('new_students', c.new_students::numeric, p.new_students::numeric),
         ('new_enrollments', c.new_enrollments::numeric, p.new_enrollments::numeric),
         ('attendance_rate', c.attendance_rate, p.attendance_rate),
         ('fill_rate', c.fill_rate, p.fill_rate),
         ('teaching_hours', c.teaching_hours, p.teaching_hours),
         ('payroll', c.payroll, p.payroll),
         ('leads', c.leads::numeric, p.leads::numeric),
         ('lead_conversion', c.lead_conversion, p.lead_conversion),
         ('ielts_average', c.ielts_average, p.ielts_average)
       ) as m(metric, current_value, previous_value)
$$;

-- Month by month, for the small charts on each tile.
create function public.director_monthly(p_months integer default 12, p_branch uuid default null)
returns table (month date, revenue numeric, expenses numeric, new_students integer, new_enrollments integer, attendance_rate numeric)
language sql stable security invoker set search_path = ''
as $$
  with months as (
    select generate_series(
      date_trunc('month', (now() at time zone 'Asia/Ulaanbaatar')::date) - make_interval(months => least(greatest(p_months, 1), 36) - 1),
      date_trunc('month', (now() at time zone 'Asia/Ulaanbaatar')::date),
      interval '1 month'
    )::date as month
  )
  select
    m.month,
    (select coalesce(sum(p.amount), 0) from public.payments p join public.enrollments e on e.id = p.enrollment_id join public.groups g on g.id = e.group_id
      where p.paid_on >= m.month and p.paid_on < (m.month + interval '1 month')::date and (p_branch is null or g.branch_id = p_branch)),
    (select coalesce(sum(x.amount), 0) from public.expenses x
      where x.spent_on >= m.month and x.spent_on < (m.month + interval '1 month')::date and (p_branch is null or x.branch_id = p_branch)),
    (select count(*)::integer from public.students s
      where s.created_at >= (m.month::timestamp at time zone 'Asia/Ulaanbaatar')
        and s.created_at < ((m.month + interval '1 month')::timestamp at time zone 'Asia/Ulaanbaatar')
        and (p_branch is null or s.branch_id = p_branch)),
    (select count(*)::integer from public.enrollments e join public.groups g on g.id = e.group_id
      where e.enrolled_on >= m.month and e.enrolled_on < (m.month + interval '1 month')::date and (p_branch is null or g.branch_id = p_branch)),
    (select case when count(*) filter (where a.status <> 'excused') > 0
        then round(100.0 * count(*) filter (where a.status in ('present', 'late')) / count(*) filter (where a.status <> 'excused'), 1) end
      from public.attendance a join public.class_sessions s on s.id = a.session_id join public.groups g on g.id = s.group_id
      where s.starts_at >= (m.month::timestamp at time zone 'Asia/Ulaanbaatar')
        and s.starts_at < ((m.month + interval '1 month')::timestamp at time zone 'Asia/Ulaanbaatar')
        and (p_branch is null or g.branch_id = p_branch))
  from months m
  order by m.month
$$;

-- The same figures per branch, to compare them side by side.
create function public.director_branches(p_from date, p_to date)
returns table (
  branch_id uuid,
  branch text,
  revenue numeric,
  expenses numeric,
  outstanding numeric,
  collection_rate numeric,
  active_students integer,
  new_enrollments integer,
  attendance_rate numeric,
  fill_rate numeric
)
language sql stable security invoker set search_path = ''
as $$
  select b.id, b.name, k.revenue, k.expenses, k.outstanding, k.collection_rate, k.active_students, k.new_enrollments, k.attendance_rate, k.fill_rate
  from public.branches b
  cross join lateral private.period_kpis(p_from, p_to, b.id) k
  order by k.revenue desc
$$;

revoke execute on function
  private.period_kpis(date, date, uuid),
  public.director_kpis(date, date, date, date, uuid),
  public.director_monthly(integer, uuid),
  public.director_branches(date, date)
from public, anon;

grant execute on function
  private.period_kpis(date, date, uuid),
  public.director_kpis(date, date, date, date, uuid),
  public.director_monthly(integer, uuid),
  public.director_branches(date, date)
to authenticated, service_role;
