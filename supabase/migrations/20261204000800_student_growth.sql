-- The student's Growth page: how much of each stage of the programme is behind them, and how their vocabulary has grown.
-- Both act on the caller's own record only, like every portal_* function.

-- A stage's lessons: all of them, those already held, and those of them the student missed.
create function public.portal_stages()
returns table (
  group_code text,
  stage_no integer,
  name text,
  teacher_name text,
  start_date date,
  end_date date,
  lessons integer,
  held integer,
  missed integer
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
  select g.code, cs.position::integer, cs.name, t.full_name, cs.start_date, cs.end_date,
         count(s.id)::integer,
         count(s.id) filter (where s.starts_at <= now())::integer,
         count(s.id) filter (where s.starts_at <= now() and a.status in ('absent', 'excused'))::integer
  from public.enrollments e
  join public.groups g on g.id = e.group_id
  join public.class_stages cs on cs.group_id = g.id
  left join public.teachers t on t.id = cs.teacher_id
  left join public.class_sessions s on s.group_id = g.id and s.status <> 'cancelled'
    and s.starts_at >= (cs.start_date::timestamp at time zone 'Asia/Ulaanbaatar')
    and s.starts_at < ((cs.end_date + 1)::timestamp at time zone 'Asia/Ulaanbaatar')
  left join public.attendance a on a.session_id = s.id and a.student_id = v_student
  where e.student_id = v_student and e.status = 'active'
  group by g.id, g.code, g.start_date, cs.position, cs.name, cs.start_date, cs.end_date, t.full_name
  order by g.start_date desc, g.code, cs.position;
end;
$$;

-- The days on which words became known, and how many (a known word is not marked again unless it was forgotten).
create function public.portal_word_growth()
returns table (day date, learned integer)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_student uuid := private.my_student_id();
begin
  if v_student is null then
    return;
  end if;
  return query
  select (vp.updated_at at time zone 'Asia/Ulaanbaatar')::date, count(*)::integer
  from private.vocab_plan(v_student) p
  join public.vocab_words w on w.deck_id = p.deck_id
  join public.vocab_progress vp on vp.word_id = w.id and vp.student_id = v_student
  where vp.known
  group by 1
  order by 1;
end;
$$;

revoke execute on function public.portal_stages(), public.portal_word_growth() from public, anon;
grant execute on function public.portal_stages(), public.portal_word_growth() to authenticated;
