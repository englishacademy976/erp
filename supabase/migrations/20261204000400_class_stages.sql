-- A class goes through its programme's stages (grammar, academic reading, IELTS), each with its own dates and its own teacher.
-- groups.teacher_id stays the teacher of the stage the class is in today: lists, the student site and reports read that one.

create table public.class_stages (
  group_id uuid not null references public.groups (id) on delete cascade,
  position smallint not null check (position > 0),
  name text not null check (length(name) between 1 and 60),
  start_date date not null,
  end_date date not null,
  teacher_id uuid references public.teachers (id) on delete set null,
  primary key (group_id, position),
  check (end_date >= start_date)
);
create index on public.class_stages (teacher_id);

grant select, insert, update, delete on public.class_stages to authenticated, service_role;
alter table public.class_stages enable row level security;
create policy class_stages_select on public.class_stages for select to authenticated
  using ((select private.is_staff()) or (select private.has_role('info')) or private.teaches_group(group_id));
create policy class_stages_insert on public.class_stages for insert to authenticated
  with check ((select private.has_role('admin', 'manager')));
create policy class_stages_update on public.class_stages for update to authenticated
  using ((select private.has_role('admin', 'manager'))) with check ((select private.has_role('admin', 'manager')));
create policy class_stages_delete on public.class_stages for delete to authenticated
  using ((select private.has_role('admin', 'manager')));

-- Classes opened before this have one stage: the whole course.
insert into public.class_stages (group_id, position, name, start_date, end_date, teacher_id)
select g.id, 1, left(c.name, 60), g.start_date, g.end_date, g.teacher_id
from public.groups g join public.courses c on c.id = g.course_id;

-- ---------------------------------------------------------------------------
-- Whose class it is: the teacher of today's stage, and of any stage still to come (they register students and set homework).
-- ---------------------------------------------------------------------------
create or replace function private.leads_class(p_group uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.groups g
    where g.id = p_group and g.status in ('planned', 'active')
      and (
        g.teacher_id = private.my_teacher_id()
        or exists (
          select 1 from public.class_stages s
          where s.group_id = g.id and s.teacher_id = private.my_teacher_id()
            and s.end_date >= (now() at time zone 'Asia/Ulaanbaatar')::date
        )
      )
  )
$$;

create or replace function private.teaches_student(p_student_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.enrollments e
    join public.groups g on g.id = e.group_id
    where e.student_id = p_student_id
      and (
        g.teacher_id = private.my_teacher_id()
        or exists (select 1 from public.class_stages s where s.group_id = g.id and s.teacher_id = private.my_teacher_id())
      )
  )
$$;

create or replace function public.teacher_classes()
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
         private.leads_class(g.id),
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
  order by private.leads_class(g.id) desc, n.starts_at nulls last, g.code;
end;
$$;

create or replace function public.teacher_homework(p_group uuid default null)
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
  where case when p_group is not null then h.group_id = p_group else g.teacher_id = v_teacher
              or exists (select 1 from public.class_stages cs where cs.group_id = g.id and cs.teacher_id = v_teacher) end
  order by h.due_at desc, h.created_at desc
  limit 300;
end;
$$;

-- ---------------------------------------------------------------------------
-- Every night each class passes to the teacher of the stage it has reached, and a class whose first day has come is running.
-- ---------------------------------------------------------------------------
create function private.hand_over_classes()
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
begin
  update public.groups g
  set teacher_id = n.teacher_id
  from (
    -- The latest stage that has started, or the first one while none has.
    select distinct on (s.group_id) s.group_id, s.teacher_id
    from public.class_stages s
    order by s.group_id, (s.start_date <= v_today) desc, case when s.start_date <= v_today then -s.position else s.position end
  ) n
  where n.group_id = g.id and g.status in ('planned', 'active') and g.teacher_id is distinct from n.teacher_id;
  update public.groups set status = 'active' where status = 'planned' and start_date <= v_today;
end;
$$;
revoke execute on function private.hand_over_classes() from public, anon;
grant execute on function private.hand_over_classes() to authenticated, service_role;

do $do$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('hand-over-classes', '5 16 * * *', 'select private.hand_over_classes()'); -- 00:05 in Ulaanbaatar
  end if;
end;
$do$;

-- ---------------------------------------------------------------------------
-- Opens classes with their stages and whole lesson calendar, all or none. Runs as the caller: row policies decide who may.
-- ---------------------------------------------------------------------------
create or replace function public.open_classes(p_classes jsonb)
returns integer
language plpgsql volatile security invoker set search_path = ''
as $$
declare
  v_item jsonb;
  v_class public.groups;
  v_id uuid;
  v_count integer := 0;
begin
  for v_item in select value from jsonb_array_elements(p_classes) loop
    v_class := jsonb_populate_record(null::public.groups, v_item);
    insert into public.groups (code, course_id, start_date, end_date, weekdays, start_time, end_time, capacity, status)
    values (v_class.code, v_class.course_id, v_class.start_date, v_class.end_date, v_class.weekdays, v_class.start_time, v_class.end_time,
            v_class.capacity, v_class.status)
    returning id into v_id;
    insert into public.class_stages (group_id, position, name, start_date, end_date, teacher_id)
    select v_id, s.n, s.value ->> 'name', (s.value ->> 'start_date')::date, (s.value ->> 'end_date')::date, (s.value ->> 'teacher_id')::uuid
    from jsonb_array_elements(v_item -> 'stages') with ordinality s (value, n);
    perform public.generate_group_sessions(v_id);
    update public.class_sessions l
    set teacher_id = s.teacher_id
    from public.class_stages s
    where l.group_id = v_id and s.group_id = v_id and (l.starts_at at time zone 'Asia/Ulaanbaatar')::date between s.start_date and s.end_date;
    v_count := v_count + 1;
  end loop;
  perform private.hand_over_classes();
  return v_count;
end;
$$;

-- Gives one stage of a class to a teacher, with its lessons that have not happened yet.
create function public.assign_stage(p_group uuid, p_position integer, p_teacher uuid)
returns void
language plpgsql volatile security invoker set search_path = ''
as $$
begin
  update public.class_stages s set teacher_id = p_teacher where s.group_id = p_group and s.position = p_position;
  if not found then
    raise exception 'No such stage, or not allowed' using errcode = '42501';
  end if;
  update public.class_sessions l
  set teacher_id = p_teacher
  from public.class_stages s
  where s.group_id = p_group and s.position = p_position and l.group_id = p_group and l.status = 'scheduled' and l.starts_at > now()
    and (l.starts_at at time zone 'Asia/Ulaanbaatar')::date between s.start_date and s.end_date;
  perform private.hand_over_classes();
end;
$$;
revoke execute on function public.assign_stage(uuid, integer, uuid) from public, anon;
grant execute on function public.assign_stage(uuid, integer, uuid) to authenticated;
