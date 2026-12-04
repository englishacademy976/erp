-- Teachers' access belongs to the engineer: only the engineer lets a teacher in, changes or ends their access, or says which
-- teacher record an account opens. Admins and directors keep managing the rest of the staff.
--
-- Two guards hold this for every path through the API: the one on profiles (role and access) and a new one on
-- teachers.profile_id (which teacher an account is). Scripts and the Auth API run without a signed-in user and pass, as before.

create or replace function private.guard_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
  if new.role in ('accountant', 'parent') and (tg_op = 'INSERT' or new.role is distinct from old.role) then
    raise exception 'The % role is no longer used', new.role using errcode = '42501';
  end if;
  if new.role = 'engineer' and not exists (select 1 from private.engineer_accounts e where e.user_id = new.id) then
    raise exception 'The engineer role is reserved' using errcode = '42501';
  end if;
  if tg_op = 'INSERT' or v_actor is null then
    return new;
  end if;
  if new.id is distinct from old.id or new.email is distinct from old.email then
    raise exception 'The account id and email are managed by Auth' using errcode = '42501';
  end if;
  if new.role is not distinct from old.role and new.is_active is not distinct from old.is_active then
    return new;
  end if;
  if new.id = v_actor then
    raise exception 'You cannot change your own role or access' using errcode = '42501';
  end if;
  -- Managers and class teachers may turn a brand-new, never-activated account into a student account. Neither can update profiles
  -- through the API (row policy), so this only happens inside public.link_portal_account, which checks whose student it is.
  if new.role = 'student' and new.is_active and not old.is_active and old.role = 'teacher'
     and not exists (select 1 from public.teachers t where t.profile_id = new.id)
     and (private.has_role('admin', 'manager') or private.my_teacher_id() is not null) then
    return new;
  end if;
  if not (private.has_role('admin') or private.is_engineer()) then
    raise exception 'Only an administrator can change roles' using errcode = '42501';
  end if;
  if 'engineer' in (old.role, new.role) and not private.is_engineer() then
    raise exception 'Only the engineer can manage the engineer role' using errcode = '42501';
  end if;
  -- A new account is an inactive 'teacher' row until someone gives it a role, so that first step to another role stays open.
  if (new.role = 'teacher' or old.role = 'teacher' and (old.is_active or exists (select 1 from public.teachers t where t.profile_id = old.id)))
     and not private.is_engineer() then
    raise exception 'Only the engineer manages teachers'' access' using errcode = '42501';
  end if;
  if 'director' in (old.role, new.role) and not (private.current_app_role() = 'director' or private.is_engineer()) then
    raise exception 'Only a director can manage the director role' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Which account opens a teacher record decides whose classes, students and pay it shows.
create function private.guard_teacher_login()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select auth.uid()) is not null and not private.is_engineer()
     and new.profile_id is distinct from (case when tg_op = 'UPDATE' then old.profile_id end) then
    raise exception 'Only the engineer links a login to a teacher' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function private.guard_teacher_login() from public, anon, authenticated;
create trigger guard_teacher_login before insert or update of profile_id on public.teachers
  for each row execute function private.guard_teacher_login();
