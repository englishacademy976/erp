-- The academy runs one six-month programme in stages: grammar, academic reading, then IELTS. A course keeps its stages in order,
-- each with its length in months, so a class knows when it ends and a student sees which stage they are in.
alter table public.courses
  add column stages jsonb not null default '[]' check (jsonb_typeof(stages) = 'array');

-- The student's course plan, with those stages (a new column means a new function).
drop function public.portal_courses();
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
  lessons_done integer,
  stages jsonb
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
         (select count(*)::integer from public.class_sessions s where s.group_id = g.id and s.status <> 'cancelled' and s.starts_at <= now()),
         c.stages
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.courses c on c.id = g.course_id
  left join public.teachers t on t.id = g.teacher_id
  where e.student_id = v_student and e.status in ('active', 'completed')
  order by (e.status = 'active') desc, g.start_date desc;
end;
$$;

revoke execute on function public.portal_courses() from public, anon;
grant execute on function public.portal_courses() to authenticated;
