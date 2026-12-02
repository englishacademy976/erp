-- Personal to-do list shown on the dashboard. A task belongs to whoever created it and, optionally, to the colleague it is
-- assigned to; both can see and tick it off. Admins see every task so nothing gets lost when someone leaves.

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 300),
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index on public.tasks (created_by, done);
create index on public.tasks (assigned_to, done);
create index on public.tasks (due_date);

grant select, insert, update, delete on public.tasks to authenticated, service_role;
alter table public.tasks enable row level security;

create policy tasks_select on public.tasks for select to authenticated
  using (
    (select private.current_app_role()) is not null
    and (created_by = (select auth.uid()) or assigned_to = (select auth.uid()) or (select private.has_role('admin')))
  );
create policy tasks_insert on public.tasks for insert to authenticated
  with check ((select private.current_app_role()) is not null and created_by = (select auth.uid()));
create policy tasks_update on public.tasks for update to authenticated
  using (created_by = (select auth.uid()) or assigned_to = (select auth.uid()) or (select private.has_role('admin')))
  with check (created_by = (select auth.uid()) or assigned_to = (select auth.uid()) or (select private.has_role('admin')));
create policy tasks_delete on public.tasks for delete to authenticated
  using (created_by = (select auth.uid()) or (select private.has_role('admin')));
