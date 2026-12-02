// Applies every migration and the seed to an in-memory Postgres (PGlite) with small stand-ins for Supabase's
// auth schema and roles, then checks the report functions and the row-level security model.
//
//   node scripts/db-local.mjs            check migrations + seed + RLS
//   node scripts/db-local.mjs --types    also write packages/db/src/database.types.ts from the result
//
// It needs no Supabase project, so it is the quickest way to validate a migration before `pnpm db:push`.
import { PGlite } from "@electric-sql/pglite";
import { loadSeed, pushMigrations, writeTypes } from "./lib/tasks.mjs";

const SUPABASE_STUBS = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  create schema auth;
  grant usage on schema auth to anon, authenticated, service_role;
  create table auth.users (
    id uuid primary key default gen_random_uuid(),
    email text,
    raw_user_meta_data jsonb not null default '{}',
    raw_app_meta_data jsonb not null default '{}'
  );
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $$;
  grant execute on function auth.uid() to anon, authenticated, service_role;
`;

const db = new PGlite();
const query = async (sql, params) => (await db.query(sql, params)).rows;
const one = async (sql, params) => (await query(sql, params))[0];
let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "  FAIL"} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

await db.exec(SUPABASE_STUBS);

// The same tasks scripts/setup.mjs runs against Supabase, here against PGlite.
const local = { kind: "PGlite", query, script: (sql) => db.exec(sql), close: () => db.close() };
try {
  console.log(`${await pushMigrations(local)} migration(s) applied`);
  check("a second push applies nothing", (await pushMigrations(local)) === 0);
} catch (error) {
  console.error(`\nMigrations failed: ${error.message}`);
  process.exit(1);
}

if (process.argv.includes("--types")) console.log(`wrote ${await writeTypes(local)}`);

const started = Date.now();
try {
  check("seed loads into an empty database", (await loadSeed(local)) === true);
  check("seeding again is skipped", (await loadSeed(local)) === false);
} catch (error) {
  console.error(`\nSeed failed: ${error.message}`);
  process.exit(1);
}
console.log(`seeded in ${((Date.now() - started) / 1000).toFixed(1)}s\n`);

const counts = await one(`
  select (select count(*) from public.students)::int as students, (select count(*) from public.groups)::int as groups,
         (select count(*) from public.enrollments)::int as enrollments, (select count(*) from public.payments)::int as payments,
         (select count(*) from public.class_sessions)::int as sessions, (select count(*) from public.attendance)::int as attendance,
         (select count(*) from public.exam_results)::int as exams, (select count(*) from public.leads)::int as leads,
         (select count(*) from public.expenses)::int as expenses`);
console.log("rows:", counts);
check("groups in every status", (await one(`select count(distinct status)::int as n from public.groups`)).n === 3);
const overlap = `a.id < b.id and a.start_date <= b.end_date and b.start_date <= a.end_date and a.weekdays && b.weekdays
                 and a.start_time < b.end_time and b.start_time < a.end_time`;
const booking = await one(`
  select (select count(*) from public.groups a join public.groups b on a.teacher_id = b.teacher_id and ${overlap})::int as teacher_clashes,
         (select count(*) from public.groups a join public.groups b on a.room_id = b.room_id and ${overlap})::int as room_clashes,
         (select count(*) from public.groups where teacher_id is null)::int as without_teacher,
         (select count(*) from public.groups where room_id is null)::int as without_room`);
check("no teacher or room is double-booked", booking.teacher_clashes === 0 && booking.room_clashes === 0, JSON.stringify(booking));
check("every class has a teacher and a room", booking.without_teacher === 0 && booking.without_room === 0, JSON.stringify(booking));

// Users: one per role, plus a teacher linked to the first teacher record, plus an un-provisioned sign-up.
// Mirrors the Auth admin API: the user row is inserted first and app_metadata (with the role) is written by a later UPDATE.
const makeUser = async (email, role) => {
  const { id } = await one(
    `insert into auth.users (email, raw_app_meta_data, raw_user_meta_data) values ($1, '{"provider":"email"}', '{"full_name":"Test"}') returning id`,
    [email],
  );
  if (role) await query(`update auth.users set raw_app_meta_data = raw_app_meta_data || $2::jsonb where id = $1`, [id, JSON.stringify({ role })]);
  return id;
};
const admin = await makeUser("admin@test.local", "admin");
const accountant = await makeUser("accountant@test.local", "accountant");
const teacherUser = await makeUser("teacher@test.local", "teacher");
const stranger = await makeUser("stranger@test.local", null);
const teacher = await one(`
  select t.id from public.teachers t join public.groups g on g.teacher_id = t.id
  where g.status = 'active' group by t.id order by count(*) desc limit 1`);
await query(`update public.teachers set profile_id = $1 where id = $2`, [teacherUser, teacher.id]);
check("sign-up without app role is inactive", (await one(`select is_active from public.profiles where id = $1`, [stranger])).is_active === false);
const adminProfile = await one(`select role, is_active from public.profiles where id = $1`, [admin]);
check("role written after insert activates the profile", adminProfile.role === "admin" && adminProfile.is_active === true);
// An admin deactivates the accountant, then changes their role: the account must stay deactivated.
await query(`update public.profiles set is_active = false where id = $1`, [accountant]);
await query(`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"manager"}' where id = $1`, [accountant]);
const changed = await one(`select role, is_active from public.profiles where id = $1`, [accountant]);
check("role change keeps a deactivated account deactivated", changed.role === "manager" && changed.is_active === false);
await query(`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"accountant"}' where id = $1`, [accountant]);
await query(`update public.profiles set is_active = true where id = $1`, [accountant]);

const as = async (userId, fn) => {
  await db.exec("reset role");
  await query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId]);
  await db.exec("set role authenticated");
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
  }
};
const count = async (table) => (await one(`select count(*)::int as n from ${table}`)).n;

const total = { students: counts.students, payments: counts.payments, groups: counts.groups };

await as(admin, async () => {
  check("admin sees all students", (await count("public.students")) === total.students);
  const summary = await one(`select * from public.dashboard_summary()`);
  check("dashboard_summary returns data", Number(summary.active_students) > 0 && Number(summary.revenue_month) >= 0, JSON.stringify(summary));
  const revenue = await query(`select * from public.revenue_by_month(12)`);
  check("revenue_by_month has 12 months with revenue", revenue.length === 12 && revenue.every((r) => Number(r.revenue) > 0));
  const hours = await query(`select * from public.teacher_hours(date_trunc('month', current_date)::date, current_date)`);
  check("teacher_hours lists teachers", hours.length === 10, `${hours.length} teachers`);
  for (const fn of [
    "revenue_by_program(current_date - 365, current_date)",
    "enrollments_by_month(12)",
    "attendance_by_week(12)",
    "students_by_level()",
    "students_by_program()",
    "lead_funnel()",
    "exam_progress('ielts_mock', 12)",
  ]) {
    const rows = await query(`select * from public.${fn}`);
    check(`${fn} returns rows`, rows.length > 0, `${rows.length}`);
  }
  check("student_balances shows debtors", (await one(`select count(*)::int as n from public.student_balances where balance > 0`)).n > 0);
  check("group_overview counts enrolments", (await one(`select sum(enrolled)::int as n from public.group_overview`)).n > 0);
});

await as(accountant, async () => {
  check("accountant sees payments", (await count("public.payments")) === total.payments);
  check("accountant cannot see leads", (await count("public.leads")) === 0);
  let blocked = false;
  try {
    await query(`insert into public.students (first_name, last_name) values ('X', 'Y')`);
  } catch {
    blocked = true;
  }
  check("accountant cannot create students", blocked);
});

await as(teacherUser, async () => {
  const groups = await count("public.groups");
  const students = await count("public.students");
  check("teacher sees only own groups", groups > 0 && groups < total.groups, `${groups} of ${total.groups}`);
  check("teacher sees only own students", students > 0 && students < total.students, `${students} of ${total.students}`);
  check("teacher sees no payments", (await count("public.payments")) === 0);
  check("teacher sees own teacher row only", (await count("public.teachers")) === 1);
  const session = await one(`select id from public.class_sessions where teacher_id = $1 and status = 'scheduled' limit 1`, [teacher.id]);
  const updated = await query(`update public.class_sessions set topic = 'Updated by teacher' where id = $1 returning id`, [session.id]);
  check("teacher can update own session", updated.length === 1);
  let blocked = false;
  try {
    await query(`update public.profiles set role = 'admin' where id = $1`, [teacherUser]);
    blocked = (await one(`select role from public.profiles where id = $1`, [teacherUser])).role !== "admin";
  } catch {
    blocked = true;
  }
  check("teacher cannot promote themself", blocked);
});

await as(stranger, async () => {
  check("inactive user sees nothing", (await count("public.students")) + (await count("public.courses")) === 0);
});

await as(teacherUser, async () => {
  check("teacher can add a task", (await query(`insert into public.tasks (title) values ('Test task') returning id`)).length === 1);
  let blocked = false;
  try {
    await query(`insert into public.tasks (title, created_by) values ('Forged', $1)`, [admin]);
  } catch {
    blocked = true;
  }
  check("nobody can create a task in someone else's name", blocked);
});
await as(accountant, async () => check("tasks are private to their owner", (await count("public.tasks")) === 0));
await as(admin, async () => check("admin sees every task", (await count("public.tasks")) === 1));

if (process.argv.includes("--report")) {
  for (const fn of [
    "dashboard_summary()",
    "revenue_by_month(14)",
    "revenue_by_program(current_date - 365, current_date)",
    "attendance_by_week(8)",
    "teacher_hours(date_trunc('month', current_date - 30)::date, (date_trunc('month', current_date) - interval '1 day')::date)",
    "students_by_program()",
    "lead_funnel()",
    "exam_progress('ielts_mock', 8)",
  ]) {
    console.log(`\n${fn}`);
    console.table(await query(`select * from public.${fn}`));
  }
}

console.log(failures ? `\n${failures} check(s) failed` : "\nall checks passed");
process.exit(failures ? 1 : 0);
