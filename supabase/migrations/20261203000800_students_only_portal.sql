-- The academy's decision: the portal is for students themselves only, and it shows no money. Parent accounts and the
-- accountant role are retired; payments and expenses stay with the office (admin, director, manager).
--
-- Postgres cannot drop enum values, so 'accountant' and 'parent' remain in app_role, but the profile guard now refuses to
-- give them to anyone, and existing accounts with them are switched off.

-- ---------------------------------------------------------------------------
-- No payment data in the portal at all
-- ---------------------------------------------------------------------------
drop function public.portal_balances(uuid);
drop function public.portal_payments(uuid);

-- ---------------------------------------------------------------------------
-- Students only: a portal user sees exactly one student, themself
-- ---------------------------------------------------------------------------
create or replace function private.can_view_student(p_student uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  -- coalesce: `x = null` is null, which must never count as "yes".
  select p_student is not null and coalesce(p_student = private.my_student_id(), false)
$$;

create or replace function public.portal_me()
returns table (
  kind text,
  student_id uuid,
  code text,
  first_name text,
  last_name text,
  level public.cefr_level,
  target_score numeric,
  branch text,
  nickname text,
  avatar text,
  goal text,
  interests text[],
  bio text,
  leaderboard_opt_in boolean,
  profile_completed boolean,
  xp integer,
  xp_level integer,
  xp_title text,
  level_min integer,
  next_level_min integer,
  badges integer
)
language sql stable security definer set search_path = ''
as $$
  with me as (
    select s.id, coalesce((select sum(x.points) from public.xp_events x where x.student_id = s.id), 0)::integer as xp
    from public.students s
    where s.id = private.my_student_id()
  )
  select
    'student'::text, s.id, s.code, s.first_name, s.last_name, s.level, s.target_score, b.name,
    sp.nickname, coalesce(sp.avatar, 'owl'), sp.goal, coalesce(sp.interests, '{}'), sp.bio, coalesce(sp.leaderboard_opt_in, true),
    sp.completed_at is not null,
    me.xp, lv.level, lv.title, lv.min_xp,
    (select min(n.min_xp) from public.xp_levels n where n.min_xp > me.xp),
    (select count(*)::integer from public.student_badges sb where sb.student_id = s.id)
  from me
  join public.students s on s.id = me.id
  left join public.branches b on b.id = s.branch_id
  left join public.student_profiles sp on sp.student_id = s.id
  left join lateral (select l.level, l.title, l.min_xp from public.xp_levels l where l.min_xp <= greatest(me.xp, 0) order by l.min_xp desc limit 1) lv on true
$$;

-- The office links a freshly created account to a student (no more parent accounts).
drop function public.link_portal_account(uuid, uuid, text, text);

create function public.link_portal_account(p_user uuid, p_student uuid)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  if not private.has_role('admin', 'manager') then
    raise exception 'Only the office can invite to the portal' using errcode = '42501';
  end if;
  select * into v_profile from public.profiles where id = p_user;
  if v_profile.id is null then
    raise exception 'No such account' using errcode = '22023';
  end if;
  if not exists (select 1 from public.students where id = p_student) then
    raise exception 'No such student' using errcode = '22023';
  end if;
  if exists (select 1 from public.students where id = p_student and profile_id is not null and profile_id <> p_user) then
    raise exception 'This student already has a portal account' using errcode = '23505';
  end if;
  if not (v_profile.role = 'student' and v_profile.is_active) then
    update public.profiles set role = 'student', is_active = true where id = p_user;
  end if;
  update public.students set profile_id = p_user where id = p_student;

  insert into public.audit_log (actor_id, actor_role, action, table_name, row_id, changes)
  values ((select auth.uid()), private.current_app_role(), 'event', 'students', p_student::text, jsonb_build_object('event', 'portal_invited'));
end;
$$;

revoke execute on function public.link_portal_account(uuid, uuid) from public, anon;
grant execute on function public.link_portal_account(uuid, uuid) to authenticated;

-- Parents are gone, so the guardian links go too (the audit log keeps their history).
drop table public.guardians;

create or replace function private.check_portal_link()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.profile_id is not null and not exists (select 1 from public.profiles p where p.id = new.profile_id and p.role = 'student') then
    raise exception 'Only a student account can be linked to a student' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Retired roles: nobody can be given 'accountant' or 'parent' any more, in any context.
-- ---------------------------------------------------------------------------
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
  -- Office managers may turn a brand-new, never-activated account into a student account (the portal invite).
  if new.role = 'student' and new.is_active and not old.is_active and old.role = 'teacher'
     and not exists (select 1 from public.teachers t where t.profile_id = new.id)
     and private.has_role('admin', 'manager') then
    return new;
  end if;
  if not (private.has_role('admin') or private.is_engineer()) then
    raise exception 'Only an administrator can change roles' using errcode = '42501';
  end if;
  if 'engineer' in (old.role, new.role) and not private.is_engineer() then
    raise exception 'Only the engineer can manage the engineer role' using errcode = '42501';
  end if;
  if 'director' in (old.role, new.role) and not (private.current_app_role() = 'director' or private.is_engineer()) then
    raise exception 'Only a director can manage the director role' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Existing accountant and parent accounts stop working (an admin can give a former accountant another role).
update public.profiles set is_active = false where role in ('accountant', 'parent') and is_active;
