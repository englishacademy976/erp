-- What the director watches: how every running class is doing, and what each teacher has left undone.
--
-- SECURITY INVOKER, for the training office and the director: the role condition comes first, so a teacher who calls them through the
-- API gets nothing at once instead of a slow walk through row-level security.

-- The last four weeks of every running class beside the four before them. Rates are percentages; null when there was nothing to count.
create function public.director_classes()
returns table (
  group_id uuid,
  code text,
  course text,
  stage text,
  teacher_id uuid,
  teacher text,
  color text,
  start_date date,
  end_date date,
  capacity integer,
  students integer,
  attendance_now numeric,
  attendance_before numeric,
  homework_now numeric,
  homework_before numeric,
  marks_now numeric,
  marks_before numeric,
  away integer,
  gone integer,
  weeks numeric[]
)
language sql stable security invoker set search_path = ''
as $$
  with running as (
    select g.* from public.groups g where (select private.has_role('admin', 'manager')) and g.status = 'active'
  ),
  -- Eight weeks of registers. `week` 0 is the last seven days.
  marks as materialized (
    select s.group_id, a.student_id, a.status, s.starts_at, floor(extract(epoch from now() - s.starts_at) / 604800)::integer as week
    from running g
    join public.class_sessions s on s.group_id = g.id and s.starts_at > now() - interval '56 days' and s.starts_at <= now()
    join public.attendance a on a.session_id = s.id
  ),
  weekly as (
    select m.group_id, m.week,
           count(*) filter (where m.status in ('present', 'late')) as came,
           count(*) filter (where m.status <> 'excused') as due
    from marks m
    group by m.group_id, m.week
  ),
  attendance as (
    select g.id as group_id,
           round(100.0 * sum(w.came) filter (where n.week < 4) / nullif(sum(w.due) filter (where n.week < 4), 0), 1) as recent,
           round(100.0 * sum(w.came) filter (where n.week >= 4) / nullif(sum(w.due) filter (where n.week >= 4), 0), 1) as earlier,
           array_agg(round(100.0 * w.came / nullif(w.due, 0), 1) order by n.week desc) as weeks
    from running g
    cross join generate_series(0, 7) as n (week)
    left join weekly w on w.group_id = g.id and w.week = n.week
    group by g.id
  ),
  -- Homework whose deadline has passed: how much of it was handed in, and how well it was done.
  tasks as (
    select h.group_id, h.due_at > now() - interval '28 days' as recent,
           round(100.0 * count(b.id) / count(*)) as handed,
           round(avg(b.score / nullif(h.max_score, 0) * 100)) as marks
    from running g
    join public.homework h on h.group_id = g.id and h.due_at > now() - interval '56 days' and h.due_at <= now()
    join public.enrollments e
      on e.group_id = h.group_id and e.status = 'active' and e.enrolled_on <= (h.due_at at time zone 'Asia/Ulaanbaatar')::date
    left join public.homework_submissions b on b.homework_id = h.id and b.student_id = e.student_id
    group by h.group_id, 2
  ),
  -- Away: marked at two lessons or more in the last two weeks and came to none. Gone: left the class, last marked in the last four weeks.
  seen as (
    select m.group_id, m.student_id, max(m.starts_at) as last_at,
           count(*) filter (where m.week < 2 and m.status <> 'excused') as due,
           count(*) filter (where m.week < 2 and m.status in ('present', 'late')) as came
    from marks m
    group by m.group_id, m.student_id
  ),
  roster as (
    select e.group_id,
           (count(*) filter (where e.status = 'active'))::integer as students,
           (count(*) filter (where e.status = 'active' and s.due >= 2 and s.came = 0))::integer as away,
           (count(*) filter (where e.status = 'dropped' and s.last_at > now() - interval '28 days'))::integer as gone
    from running g
    join public.enrollments e on e.group_id = g.id
    left join seen s on s.group_id = e.group_id and s.student_id = e.student_id
    group by e.group_id
  )
  select g.id, g.code, c.name, st.name, g.teacher_id, t.full_name, t.color, g.start_date, g.end_date, g.capacity,
         coalesce(r.students, 0), a.recent, a.earlier, h.handed, p.handed, h.marks, p.marks, coalesce(r.away, 0), coalesce(r.gone, 0), a.weeks
  from running g
  join public.courses c on c.id = g.course_id
  join attendance a on a.group_id = g.id
  left join public.teachers t on t.id = g.teacher_id
  left join public.class_stages st on st.group_id = g.id and (now() at time zone 'Asia/Ulaanbaatar')::date between st.start_date and st.end_date
  left join tasks h on h.group_id = g.id and h.recent
  left join tasks p on p.group_id = g.id and not p.recent
  left join roster r on r.group_id = g.id
  order by g.code
$$;

-- Beside each teacher's hours (teacher_hours): lessons called off, lessons whose register is missing, and hand-ins that have waited for
-- a mark for more than three days.
create function public.director_teachers(p_from date, p_to date)
returns table (teacher_id uuid, cancelled integer, unmarked integer, to_review integer)
language sql stable security invoker set search_path = ''
as $$
  with lessons as (
    select s.teacher_id,
           count(*) filter (where s.status = 'cancelled') as cancelled,
           count(*) filter (where s.status <> 'cancelled' and not exists (select 1 from public.attendance a where a.session_id = s.id)) as unmarked
    from public.class_sessions s
    where (select private.has_role('admin', 'manager'))
      and s.ends_at <= now()
      and s.starts_at >= (p_from::timestamp at time zone 'Asia/Ulaanbaatar')
      and s.starts_at < ((p_to + 1)::timestamp at time zone 'Asia/Ulaanbaatar')
    group by s.teacher_id
  ),
  waiting as (
    select g.teacher_id, count(*) as hand_ins
    from public.groups g
    join public.homework h on h.group_id = g.id
    join public.homework_submissions b on b.homework_id = h.id
    where (select private.has_role('admin', 'manager')) and g.status = 'active' and b.status = 'submitted' and b.submitted_at < now() - interval '3 days'
    group by g.teacher_id
  )
  select t.id, coalesce(l.cancelled, 0)::integer, coalesce(l.unmarked, 0)::integer, coalesce(w.hand_ins, 0)::integer
  from public.teachers t
  left join lessons l on l.teacher_id = t.id
  left join waiting w on w.teacher_id = t.id
$$;

revoke execute on function public.director_classes(), public.director_teachers(date, date) from public, anon;
grant execute on function public.director_classes(), public.director_teachers(date, date) to authenticated, service_role;
