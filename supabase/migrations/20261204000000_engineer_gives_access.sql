-- Staff sign in with Google only, and the engineer gives each person access from /system/users. A teacher's account also has
-- to be joined to their teacher record, or they see no classes. The engineer cannot read public.teachers (pay rates), so these
-- two functions show names only and change nothing but the link.

create function public.system_teachers()
returns table (id uuid, full_name text, profile_id uuid)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  return query select t.id, t.full_name, t.profile_id from public.teachers t where t.is_active or t.profile_id is not null order by t.full_name;
end;
$$;

-- Joins an account to one teacher record, or to none. private.check_teacher_link still refuses accounts that are not a teacher's.
create function public.system_link_teacher(p_profile uuid, p_teacher uuid default null)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform private.assert_engineer();
  update public.teachers t set profile_id = null where t.profile_id = p_profile and t.id is distinct from p_teacher;
  if p_teacher is null then
    return;
  end if;
  update public.teachers t set profile_id = p_profile where t.id = p_teacher and (t.profile_id is null or t.profile_id = p_profile);
  if not found then
    raise exception 'That teacher record already belongs to another account' using errcode = '23505';
  end if;
end;
$$;

revoke execute on function public.system_teachers(), public.system_link_teacher(uuid, uuid) from public, anon;
grant execute on function public.system_teachers(), public.system_link_teacher(uuid, uuid) to authenticated;
