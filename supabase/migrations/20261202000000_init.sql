-- EAM ERP: core schema
-- Domain: an English test-prep and general-English academy (IELTS, TOEFL iBT, SAT, GRE/GMAT,
-- general English by CEFR level, kids, speaking club). Multi-branch. Times are Asia/Ulaanbaatar.

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'manager', 'accountant', 'teacher');
create type public.program_type as enum ('general', 'ielts', 'toefl', 'sat', 'gre_gmat', 'kids', 'speaking');
create type public.cefr_level as enum ('pre_a1', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2');
create type public.student_status as enum ('active', 'paused', 'graduated', 'dropped');
create type public.group_status as enum ('planned', 'active', 'completed', 'cancelled');
create type public.enrollment_status as enum ('active', 'completed', 'dropped', 'transferred');
create type public.session_status as enum ('scheduled', 'completed', 'cancelled');
create type public.attendance_status as enum ('present', 'late', 'absent', 'excused');
create type public.payment_method as enum ('cash', 'card', 'qpay', 'transfer');
create type public.lead_stage as enum ('new', 'contacted', 'placement_test', 'trial', 'enrolled', 'lost');
create type public.lead_source as enum ('facebook', 'instagram', 'referral', 'walk_in', 'website', 'event', 'other');
create type public.expense_category as enum ('rent', 'salary', 'marketing', 'materials', 'utilities', 'other');
create type public.exam_type as enum ('placement', 'ielts_mock', 'toefl_mock', 'sat_mock', 'level_test');
create type public.employment_type as enum ('full_time', 'part_time');
create type public.work_log_kind as enum ('prep', 'meeting', 'substitute', 'event', 'other');

-- ---------------------------------------------------------------------------
-- Organisation
-- ---------------------------------------------------------------------------
create table public.branches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  address text,
  phone text,
  created_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references public.branches (id) on delete cascade,
  name text not null,
  capacity int not null default 12 check (capacity > 0),
  unique (branch_id, name)
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  phone text,
  role public.app_role not null default 'teacher',
  branch_id uuid references public.branches (id) on delete set null,
  is_active boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Teachers and their working hours
-- ---------------------------------------------------------------------------
create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid unique references public.profiles (id) on delete set null,
  full_name text not null,
  phone text,
  email text,
  branch_id uuid references public.branches (id) on delete set null,
  specialties public.program_type[] not null default '{}',
  hourly_rate numeric(12, 0) not null default 30000 check (hourly_rate >= 0),
  employment public.employment_type not null default 'part_time',
  color text not null default '#2563eb',
  hired_on date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Weekly availability: when a teacher is scheduled to be at work.
create table public.teacher_shifts (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7), -- ISO: 1 = Monday
  start_time time not null,
  end_time time not null,
  branch_id uuid references public.branches (id) on delete set null,
  check (end_time > start_time)
);

-- Paid non-teaching hours (lesson prep, meetings, substitutions, events).
create table public.teacher_work_logs (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  work_date date not null,
  hours numeric(5, 2) not null check (hours > 0 and hours <= 24),
  kind public.work_log_kind not null default 'other',
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Catalogue and classes
-- ---------------------------------------------------------------------------
create table public.courses (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  program public.program_type not null,
  level public.cefr_level,
  description text,
  total_sessions int not null default 24 check (total_sessions > 0),
  session_minutes int not null default 90 check (session_minutes > 0),
  price numeric(12, 0) not null check (price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  course_id uuid not null references public.courses (id) on delete restrict,
  teacher_id uuid references public.teachers (id) on delete set null,
  room_id uuid references public.rooms (id) on delete set null,
  branch_id uuid references public.branches (id) on delete set null,
  start_date date not null,
  end_date date not null,
  weekdays smallint[] not null default '{1,3,5}',
  start_time time not null,
  end_time time not null,
  capacity int not null default 12 check (capacity > 0),
  status public.group_status not null default 'planned',
  created_at timestamptz not null default now(),
  check (end_date >= start_date),
  check (end_time > start_time)
);

-- ---------------------------------------------------------------------------
-- Students, enrolments and money
-- ---------------------------------------------------------------------------
create sequence public.student_code_seq start 1001;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('EAM-' || nextval('public.student_code_seq')::text),
  first_name text not null,
  last_name text not null,
  phone text,
  email text,
  guardian_name text,
  guardian_phone text,
  birth_date date,
  level public.cefr_level,
  target_score numeric(6, 1),
  status public.student_status not null default 'active',
  source public.lead_source,
  branch_id uuid references public.branches (id) on delete set null,
  notes text,
  created_at timestamptz not null default now()
);

create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  group_id uuid not null references public.groups (id) on delete cascade,
  enrolled_on date not null default current_date,
  tuition numeric(12, 0) not null check (tuition >= 0),
  discount numeric(12, 0) not null default 0 check (discount >= 0),
  status public.enrollment_status not null default 'active',
  created_at timestamptz not null default now(),
  unique (student_id, group_id),
  check (discount <= tuition)
);

create sequence public.receipt_seq start 1;

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  amount numeric(12, 0) not null check (amount > 0),
  method public.payment_method not null,
  paid_on date not null default current_date,
  receipt_no text not null unique default ('RC-' || lpad(nextval('public.receipt_seq')::text, 6, '0')),
  note text,
  received_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid references public.branches (id) on delete set null,
  category public.expense_category not null,
  amount numeric(12, 0) not null check (amount > 0),
  spent_on date not null default current_date,
  description text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Lessons, attendance and results
-- ---------------------------------------------------------------------------
create table public.class_sessions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups (id) on delete cascade,
  teacher_id uuid references public.teachers (id) on delete set null,
  room_id uuid references public.rooms (id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.session_status not null default 'scheduled',
  topic text,
  created_at timestamptz not null default now(),
  unique (group_id, starts_at),
  check (ends_at > starts_at)
);

create table public.attendance (
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  status public.attendance_status not null,
  note text,
  marked_at timestamptz not null default now(),
  primary key (session_id, student_id)
);

create table public.exam_results (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  exam public.exam_type not null,
  taken_on date not null default current_date,
  overall numeric(5, 1) not null,
  listening numeric(5, 1),
  reading numeric(5, 1),
  writing numeric(5, 1),
  speaking numeric(5, 1),
  note text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Admissions pipeline
-- ---------------------------------------------------------------------------
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null,
  email text,
  source public.lead_source not null default 'other',
  interest public.program_type,
  stage public.lead_stage not null default 'new',
  placement_level public.cefr_level,
  assigned_to uuid references public.profiles (id) on delete set null,
  next_follow_up date,
  note text,
  student_id uuid references public.students (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
create index on public.rooms (branch_id);
create index on public.teachers (profile_id);
create index on public.teacher_shifts (teacher_id);
create index on public.teacher_work_logs (teacher_id, work_date);
create index on public.groups (course_id);
create index on public.groups (teacher_id);
create index on public.groups (status);
create index on public.students (status);
create index on public.students (created_at);
create index on public.enrollments (group_id);
create index on public.enrollments (student_id);
create index on public.payments (enrollment_id);
create index on public.payments (student_id);
create index on public.payments (paid_on);
create index on public.expenses (spent_on);
create index on public.class_sessions (starts_at);
create index on public.class_sessions (teacher_id, starts_at);
create index on public.class_sessions (group_id);
create index on public.attendance (student_id);
create index on public.exam_results (student_id, taken_on);
create index on public.leads (stage);
