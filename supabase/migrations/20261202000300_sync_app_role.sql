-- The Auth admin API creates a user in two steps: it inserts the row, then writes app_metadata in a separate UPDATE.
-- The insert trigger therefore never sees the role, so profiles came out as inactive teachers.
-- This keeps profiles.role in step with app_metadata.role on update as well.
--
-- A user is activated only when a role appears for the first time. Later role changes (the Settings page writes
-- app_metadata too) keep whatever is_active the admin set, so a deactivated account stays deactivated.

create function private.sync_app_role()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.raw_app_meta_data ? 'role'
     and (new.raw_app_meta_data ->> 'role') is distinct from (old.raw_app_meta_data ->> 'role') then
    update public.profiles
    set role = (new.raw_app_meta_data ->> 'role')::public.app_role,
        is_active = is_active or not coalesce(old.raw_app_meta_data ? 'role', false)
    where id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function private.sync_app_role() from public, anon, authenticated;

create trigger on_auth_user_app_role_changed
  after update of raw_app_meta_data on auth.users
  for each row execute function private.sync_app_role();

-- Repair accounts created before this trigger existed: a role in app_metadata on a profile that was never activated.
update public.profiles p
set role = (u.raw_app_meta_data ->> 'role')::public.app_role,
    is_active = true
from auth.users u
where u.id = p.id
  and u.raw_app_meta_data ? 'role'
  and not p.is_active
  and p.role = 'teacher'
  and (u.raw_app_meta_data ->> 'role') in ('admin', 'manager', 'accountant', 'teacher');
