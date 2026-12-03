-- A class's lessons in order with how many students came. Reading the marks through RLS runs the "is this their student"
-- check on every mark in the academy and times out for a teacher; this checks once that the caller teaches the class.
create function public.class_lessons(p_group uuid)
returns table (
  id uuid,
  starts_at timestamptz,
  ends_at timestamptz,
  topic text,
  room_name text,
  marked integer,
  attended integer
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.require_class_access(p_group);
  return query
  select s.id, s.starts_at, s.ends_at, s.topic, r.name, m.marked, m.attended
  from public.class_sessions s
  left join public.rooms r on r.id = s.room_id
  cross join lateral (
    select count(*)::integer as marked, count(*) filter (where a.status in ('present', 'late'))::integer as attended
    from public.attendance a
    where a.session_id = s.id
  ) m
  where s.group_id = p_group and s.status <> 'cancelled'
  order by s.starts_at;
end;
$$;

revoke execute on function public.class_lessons(uuid) from public, anon;
grant execute on function public.class_lessons(uuid) to authenticated;
