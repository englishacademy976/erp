-- A second number to reach someone who signed up, often a parent's. The admissions site asks for it; the office calls either.
alter table public.leads add column alt_phone text check (alt_phone is null or length(alt_phone) between 6 and 20);
