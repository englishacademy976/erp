-- New roles for the v2 platform: the director's dashboard, the engineer's technical console and the student portal.
-- Kept alone in this file on purpose: a new enum value cannot be used in the transaction that adds it, and every
-- migration file runs as one transaction. Enum values can never be removed, so add new ones with care.

alter type public.app_role add value if not exists 'director';
alter type public.app_role add value if not exists 'engineer';
alter type public.app_role add value if not exists 'student';
alter type public.app_role add value if not exists 'parent';
