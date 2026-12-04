-- Teachers keep their own timetable: they open their classes and change a class's name, days and time. The office sees every
-- lesson with its class and teacher, and still opens and changes any class.
--
-- The office moves students from one class to another. Their tuition and payments go with them.

-- ---------------------------------------------------------------------------
-- A teacher is in one class at a time. Raises, with a sentence for the person, when a class's hours meet another class its
-- teachers are in. Runs with full sight: a teacher cannot see a colleague's other classes.
-- ---------------------------------------------------------------------------
create function private.refuse_double_booking(p_group uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
  v_clash text;
begin
  select format('%s багш энэ цагт %s ангид хичээлтэй байна.', t.full_name, og.code) into v_clash
  from public.class_stages a
  join public.groups g on g.id = a.group_id
  join public.class_stages b on b.teacher_id = a.teacher_id and b.group_id <> a.group_id
    and greatest(a.start_date, b.start_date, v_today) <= least(a.end_date, b.end_date)
  join public.groups og on og.id = b.group_id and og.status in ('planned', 'active')
    and og.weekdays && g.weekdays and og.start_time < g.end_time and g.start_time < og.end_time
  join public.teachers t on t.id = a.teacher_id
  where a.group_id = p_group
  limit 1;
  if v_clash is not null then
    raise exception 'Double booking' using errcode = '23P01', detail = v_clash;
  end if;
end;
$$;
revoke execute on function private.refuse_double_booking(uuid) from public, anon;
grant execute on function private.refuse_double_booking(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Opens classes with their stages and whole lesson calendar, all or none. The office opens any; a teacher only their own.
-- ---------------------------------------------------------------------------
create or replace function public.open_classes(p_classes jsonb)
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_office boolean := private.has_role('admin', 'manager');
  v_teacher uuid := private.my_teacher_id();
  v_item jsonb;
  v_class public.groups;
  v_id uuid;
  v_count integer := 0;
begin
  if not v_office and v_teacher is null then
    raise exception 'Only the office and teachers open classes' using errcode = '42501';
  end if;
  if jsonb_typeof(p_classes) <> 'array' or jsonb_array_length(p_classes) not between 1 and 30 then
    raise exception 'Between 1 and 30 classes at a time' using errcode = '22023';
  end if;
  for v_item in select value from jsonb_array_elements(p_classes) loop
    -- A teacher's class is theirs: every stage is their own or left for the office to give out, and at least one is their own.
    if not v_office and (
      exists (select 1 from jsonb_array_elements(v_item -> 'stages') s where coalesce((s.value ->> 'teacher_id')::uuid, v_teacher) <> v_teacher)
      or not exists (select 1 from jsonb_array_elements(v_item -> 'stages') s where (s.value ->> 'teacher_id')::uuid = v_teacher)
    ) then
      raise exception 'Teachers open their own classes only' using errcode = '42501';
    end if;
    v_class := jsonb_populate_record(null::public.groups, v_item);
    insert into public.groups (code, course_id, start_date, end_date, weekdays, start_time, end_time, capacity, status)
    values (v_class.code, v_class.course_id, v_class.start_date, v_class.end_date, v_class.weekdays, v_class.start_time, v_class.end_time,
            least(v_class.capacity, 60), case when v_class.status = 'planned' then 'planned' else 'active' end::public.group_status)
    returning id into v_id;
    insert into public.class_stages (group_id, position, name, start_date, end_date, teacher_id)
    select v_id, s.n, s.value ->> 'name', (s.value ->> 'start_date')::date, (s.value ->> 'end_date')::date, (s.value ->> 'teacher_id')::uuid
    from jsonb_array_elements(v_item -> 'stages') with ordinality s (value, n);
    perform private.refuse_double_booking(v_id);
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
create or replace function public.assign_stage(p_group uuid, p_position integer, p_teacher uuid)
returns void
language plpgsql volatile security invoker set search_path = ''
as $$
begin
  update public.class_stages s set teacher_id = p_teacher where s.group_id = p_group and s.position = p_position;
  if not found then
    raise exception 'No such stage, or not allowed' using errcode = '42501';
  end if;
  perform private.refuse_double_booking(p_group);
  update public.class_sessions l
  set teacher_id = p_teacher
  from public.class_stages s
  where s.group_id = p_group and s.position = p_position and l.group_id = p_group and l.status = 'scheduled' and l.starts_at > now()
    and (l.starts_at at time zone 'Asia/Ulaanbaatar')::date between s.start_date and s.end_date;
  perform private.hand_over_classes();
end;
$$;

-- ---------------------------------------------------------------------------
-- A class's name, days and time, changed by its own teacher or the office. Lessons that have not happened yet move to the new
-- hours; past lessons, marked ones and cancelled days stay as they are.
-- ---------------------------------------------------------------------------
create function public.update_class(p_group uuid, p_code text, p_weekdays smallint[], p_start_time time, p_end_time time)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_old public.groups;
begin
  if not (private.has_role('admin', 'manager') or private.leads_class(p_group)) then
    raise exception 'You can only change your own classes' using errcode = '42501';
  end if;
  if length(btrim(coalesce(p_code, ''))) not between 1 and 40 or coalesce(cardinality(p_weekdays), 0) = 0
     or not p_weekdays <@ '{1,2,3,4,5,6,7}'::smallint[] then
    raise exception 'A class needs a name and its days' using errcode = '22023';
  end if;
  select * into v_old from public.groups where id = p_group for update;
  update public.groups
  set code = btrim(p_code), weekdays = p_weekdays, start_time = p_start_time, end_time = p_end_time
  where id = p_group;
  if v_old.weekdays = p_weekdays and v_old.start_time = p_start_time and v_old.end_time = p_end_time then
    return;
  end if;

  perform private.refuse_double_booking(p_group);
  delete from public.class_sessions s
  where s.group_id = p_group and s.status = 'scheduled' and s.starts_at > now()
    and not exists (select 1 from public.attendance a where a.session_id = s.id);
  insert into public.class_sessions (group_id, teacher_id, starts_at, ends_at)
  select p_group, st.teacher_id, (d::date + p_start_time) at time zone 'Asia/Ulaanbaatar', (d::date + p_end_time) at time zone 'Asia/Ulaanbaatar'
  from generate_series(greatest(v_old.start_date, (now() at time zone 'Asia/Ulaanbaatar')::date), v_old.end_date, interval '1 day') d
  left join public.class_stages st on st.group_id = p_group and d::date between st.start_date and st.end_date
  where extract(isodow from d)::smallint = any (p_weekdays)
    and (d::date + p_start_time) at time zone 'Asia/Ulaanbaatar' > now()
    -- A lesson already marked or cancelled that day is that day's lesson.
    and not exists (
      select 1 from public.class_sessions s where s.group_id = p_group and (s.starts_at at time zone 'Asia/Ulaanbaatar')::date = d::date
    );
end;
$$;

-- ---------------------------------------------------------------------------
-- Transfers: who moved from which class to which, and when.
-- ---------------------------------------------------------------------------
create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  from_group uuid references public.groups (id) on delete set null,
  to_group uuid references public.groups (id) on delete set null,
  moved_by uuid references public.profiles (id) on delete set null,
  moved_at timestamptz not null default now()
);
create index on public.transfers (moved_at desc);
create index on public.transfers (student_id);
create index on public.transfers (from_group);
create index on public.transfers (to_group);
create index on public.transfers (moved_by);
grant select on public.transfers to authenticated;
grant select, insert, update, delete on public.transfers to service_role;
alter table public.transfers enable row level security;
-- Written only by transfer_students.
create policy transfers_select on public.transfers for select to authenticated using ((select private.is_staff()));

create trigger audit_row after insert or update or delete on public.transfers for each row execute function private.audit_row();

-- Moves students to another class, all or none. Their tuition, discount and payments move with them, so nobody owes twice; the old
-- class keeps the student as transferred, with the attendance they had there.
create function public.transfer_students(p_students uuid[], p_from uuid, p_to uuid)
returns integer
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_to public.groups;
  v_student uuid;
  v_old public.enrollments;
  v_new uuid;
begin
  if not private.has_role('admin', 'manager') then
    raise exception 'Only the office moves students' using errcode = '42501';
  end if;
  if p_from = p_to or coalesce(cardinality(p_students), 0) not between 1 and 60 then
    raise exception 'Choose students and another class' using errcode = '22023';
  end if;
  -- Locks the class, so two transfers at once cannot both take the last seat.
  select * into v_to from public.groups where id = p_to and status in ('planned', 'active') for update;
  if v_to.id is null then
    raise exception 'No such class' using errcode = '22023';
  end if;
  if (select count(*) from public.enrollments e where e.group_id = p_to and e.status = 'active') + cardinality(p_students) > v_to.capacity then
    raise exception 'The class is full' using errcode = '23514';
  end if;

  foreach v_student in array p_students loop
    select * into v_old from public.enrollments e where e.student_id = v_student and e.group_id = p_from and e.status = 'active' for update;
    if v_old.id is null or exists (select 1 from public.enrollments e where e.student_id = v_student and e.group_id = p_to and e.status = 'active') then
      raise exception 'A student is not in the first class, or already in the second' using errcode = '23505';
    end if;
    update public.enrollments set status = 'transferred' where id = v_old.id;
    insert into public.enrollments (student_id, group_id, enrolled_on, tuition, discount)
    values (v_student, p_to, (now() at time zone 'Asia/Ulaanbaatar')::date, v_old.tuition, v_old.discount)
    -- Someone coming back to a class they once left.
    on conflict (student_id, group_id) do update
      set status = 'active', enrolled_on = excluded.enrolled_on, tuition = excluded.tuition, discount = excluded.discount
    returning id into v_new;
    update public.payments set enrollment_id = v_new where enrollment_id = v_old.id;
    insert into public.transfers (student_id, from_group, to_group, moved_by) values (v_student, p_from, p_to, (select auth.uid()));
  end loop;
  return cardinality(p_students);
end;
$$;

revoke execute on function
  public.update_class(uuid, text, smallint[], time, time),
  public.transfer_students(uuid[], uuid, uuid)
from public, anon;
grant execute on function
  public.update_class(uuid, text, smallint[], time, time),
  public.transfer_students(uuid[], uuid, uuid)
to authenticated;
