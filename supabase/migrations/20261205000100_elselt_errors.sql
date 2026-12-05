-- The public admissions site (apps/elselt) reports its errors to the engineer's log like the two others.
alter table public.app_errors drop constraint app_errors_app_check;
alter table public.app_errors add constraint app_errors_app_check check (app in ('web', 'portal', 'elselt'));
