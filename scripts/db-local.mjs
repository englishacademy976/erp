// Applies every migration and the seed to an in-memory Postgres (PGlite) with small stand-ins for Supabase's
// auth schema and roles, then checks the report functions and the row-level security model.
//
//   node scripts/db-local.mjs            check migrations + seed + RLS
//   node scripts/db-local.mjs --types    also write packages/db/src/database.types.ts from the result
//
// It needs no Supabase project, so it is the quickest way to validate a migration before `pnpm db:push`.
import { openLocalDatabase } from "./lib/local-database.mjs";
import { loadSeed, pushMigrations, writeTypes } from "./lib/tasks.mjs";

// The same tasks scripts/setup.mjs runs against Supabase, here against PGlite.
const local = await openLocalDatabase();
const { db, query } = local;
const one = async (sql, params) => (await query(sql, params))[0];
let failures = 0;
const check = (label, ok, detail = "") => {
  console.log(`${ok ? "  ok  " : "  FAIL"} ${label}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures++;
};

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
         (select count(*) from public.groups where teacher_id is null)::int as without_teacher`);
check("no teacher or room is double-booked", booking.teacher_clashes === 0 && booking.room_clashes === 0, JSON.stringify(booking));
check("every class has a teacher", booking.without_teacher === 0, JSON.stringify(booking));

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
const office = await makeUser("office@test.local", "manager");
const teacherUser = await makeUser("teacher@test.local", "teacher");
const stranger = await makeUser("stranger@test.local", null);
const teacher = await one(`
  select t.id from public.teachers t join public.groups g on g.teacher_id = t.id
  where g.status = 'active' group by t.id order by count(*) desc limit 1`);
await query(`update public.teachers set profile_id = $1 where id = $2`, [teacherUser, teacher.id]);
check("sign-up without app role is inactive", (await one(`select is_active from public.profiles where id = $1`, [stranger])).is_active === false);
const adminProfile = await one(`select role, is_active from public.profiles where id = $1`, [admin]);
check("role written after insert activates the profile", adminProfile.role === "admin" && adminProfile.is_active === true);
// After the first activation, app_metadata is only a mirror: changing it there must not change the profile's role.
await query(`update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}' where id = $1`, [office]);
const changed = await one(`select role, is_active from public.profiles where id = $1`, [office]);
check("a later app_metadata role change leaves the profile alone", changed.role === "manager" && changed.is_active === true);

// Runs fn as a signed-in user; the claim is cleared afterwards so later setup code runs as the system again.
const as = async (userId, fn) => {
  await db.exec("reset role");
  await query(`select set_config('request.jwt.claim.sub', $1, false)`, [userId]);
  await db.exec("set role authenticated");
  try {
    return await fn();
  } finally {
    await db.exec("reset role");
    await query(`select set_config('request.jwt.claim.sub', '', false)`);
  }
};
const blocked = async (fn) => {
  try {
    await fn();
    return false;
  } catch {
    return true;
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

await as(office, async () => {
  check("the office sees payments", (await count("public.payments")) === total.payments);
  check("only an admin or director records expenses", await blocked(() => query(`insert into public.expenses (category, amount) values ('other', 1000)`)));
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
await as(office, async () => check("tasks are private to their owner", (await count("public.tasks")) === 0));
await as(admin, async () => check("admin sees every task", (await count("public.tasks")) === 1));

// ---------------------------------------------------------------------------
// Role model v2: director, engineer, portal roles, the profile guard, money authorship, attendance, audit, privileges.
// ---------------------------------------------------------------------------
const director = await makeUser("director@test.local", "director");
const manager = await makeUser("manager@test.local", "manager");
const student = await makeUser("student@test.local", "student");
check("an engineer role without the allowlist is refused", await blocked(() => makeUser("fake-engineer@test.local", "engineer")));
const engineer = await makeUser("engineer@test.local", null);
await query(`insert into private.engineer_accounts (user_id, note) values ($1, 'test')`, [engineer]);
await query(`update public.profiles set role = 'engineer', is_active = true where id = $1`, [engineer]);

await as(director, async () => {
  check("director sees every payment (inherits admin)", (await count("public.payments")) === total.payments);
  check("director sees admissions", (await count("public.leads")) > 0);
});

await as(engineer, async () => {
  check("engineer sees every account", (await count("public.profiles")) >= 7);
  check("engineer sees no business data", (await count("public.payments")) + (await count("public.students")) + (await count("public.courses")) === 0);
  check("engineer cannot read the audit values", (await count("public.audit_log")) === 0);
});

await as(student, async () => {
  check(
    "a portal user sees no staff tables",
    (await count("public.courses")) + (await count("public.branches")) + (await count("public.students")) + (await count("public.tasks")) === 0,
  );
  check("a portal user cannot create staff tasks", await blocked(() => query(`insert into public.tasks (title) values ('x')`)));
});

await as(admin, async () => {
  check("admin cannot change their own role", await blocked(() => query(`update public.profiles set role = 'director' where id = $1`, [admin])));
  check("admin cannot grant the engineer role", await blocked(() => query(`update public.profiles set role = 'engineer' where id = $1`, [manager])));
  check("admin cannot grant the director role", await blocked(() => query(`update public.profiles set role = 'director' where id = $1`, [manager])));
  check("admin cannot deactivate a director", await blocked(() => query(`update public.profiles set is_active = false where id = $1`, [director])));
  const demoted = await query(`update public.profiles set role = 'info' where id = $1 returning role`, [manager]);
  check("admin can change a manager's role", demoted.length === 1);
  await query(`update public.profiles set role = 'manager' where id = $1`, [manager]);
  check("nobody can edit the audit log", await blocked(() => query(`delete from public.audit_log`)));
});
await as(director, async () => {
  const promoted = await query(`update public.profiles set role = 'director' where id = $1 returning role`, [manager]);
  check("a director can grant the director role", promoted.length === 1);
  await query(`update public.profiles set role = 'manager' where id = $1`, [manager]);
});

await as(teacherUser, async () => {
  check("a task cannot be assigned to a portal user", await blocked(() => query(`insert into public.tasks (title, assigned_to) values ('x', $1)`, [student])));
  const session = await one(`select s.id, s.group_id from public.class_sessions s where s.teacher_id = $1 limit 1`, [teacher.id]);
  await db.exec("reset role");
  const outsider = await one(
    `select id from public.students s where not exists (select 1 from public.enrollments e where e.student_id = s.id and e.group_id = $1) limit 1`,
    [session.group_id],
  );
  await db.exec("set role authenticated");
  check(
    "attendance only for students enrolled in the class",
    await blocked(() => query(`insert into public.attendance (session_id, student_id, status) values ($1, $2, 'present')`, [session.id, outsider.id])),
  );
});

const enrollment = await one(`select id, student_id from public.enrollments limit 1`);
await as(office, async () => {
  check(
    "a payment cannot be recorded in someone else's name",
    await blocked(() =>
      query(`insert into public.payments (enrollment_id, student_id, amount, method, received_by) values ($1, $2, 1000, 'cash', $3)`, [
        enrollment.id,
        enrollment.student_id,
        admin,
      ]),
    ),
  );
  const paid = await one(`insert into public.payments (enrollment_id, student_id, amount, method) values ($1, $2, 1000, 'cash') returning id, received_by`, [
    enrollment.id,
    enrollment.student_id,
  ]);
  check("a payment is recorded by the signed-in user", paid.received_by === office);
  check("the office cannot read the audit log", (await count("public.audit_log")) === 0);
  await as(admin, async () => {
    const moved = await one(`update public.payments set received_by = $2 where id = $1 returning received_by`, [paid.id, admin]);
    check("who recorded a payment never changes, even for an admin", moved.received_by === office);
  });
});
const audited = await one(`select actor_id, actor_role from public.audit_log where table_name = 'payments' order by id desc limit 1`);
check("payments are audited with the actor", audited?.actor_id === office && audited?.actor_role === "manager");
check("the seed is not in the audit log", (await one(`select count(*)::int as n from public.audit_log where table_name = 'students'`)).n === 0);
await as(director, async () => check("the director reads the audit log", (await count("public.audit_log")) > 0));

// Privileges and SECURITY DEFINER hygiene.
const anonGrants = await one(`select count(*)::int as n from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'`);
check("anon has no table privileges", anonGrants.n === 0);
const anonFunctions = await one(`
  select count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')`);
check("anon can execute no public or private function", anonFunctions.n === 0, `${anonFunctions.n}`);
const unpinned = await query(`
  select n.nspname || '.' || p.proname as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private') and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%')`);
check("every SECURITY DEFINER function pins search_path", unpinned.length === 0, unpinned.map((r) => r.fn).join(", "));
check(
  "only the service role may hit rate limits",
  !(await one(`select has_function_privilege('authenticated', 'public.rate_limit_hit(text, text, integer, integer)', 'execute') as ok`)).ok,
);
await db.exec("set role service_role");
const hits = [];
for (let i = 0; i < 3; i++) hits.push((await one(`select public.rate_limit_hit('sign_in', 'test-subject', 2, 60) as ok`)).ok);
// Every bucket the apps name (RateBucket in packages/server/src/rate-limit.ts): one the table refused would let everything through.
const buckets = ["sign_in", "client_error", "invite", "registration", "phone"];
const counted = await Promise.all(buckets.map((b) => one(`select public.rate_limit_hit($1, 'bucket-test', 5, 60) as ok`, [b]).catch(() => ({ ok: false }))));
await db.exec("reset role");
check("rate limit allows up to the maximum, then refuses", hits.join() === "true,true,false", hits.join());
check(
  "every bucket the apps use is counted",
  counted.every((r) => r.ok),
  buckets.filter((_, i) => !counted[i].ok).join(", "),
);

// XP and the student portal.
check("the seed earned XP and badges", (await count("public.xp_events")) > 1000 && (await count("public.student_badges")) > 100);
const pupil = await one(
  `
  select e.student_id as id, e.group_id from public.enrollments e join public.groups g on g.id = e.group_id
  where e.status = 'active' and g.status = 'active' and g.teacher_id = $1
    and exists (select 1 from public.attendance a join public.class_sessions s on s.id = a.session_id where a.student_id = e.student_id and s.group_id = g.id)
  limit 1`,
  [teacher.id],
);
const sibling = await one(`select id from public.students where id <> $1 limit 1`, [pupil.id]);
const studentLogin = await makeUser("pupil@test.local", null);
await as(manager, async () => {
  await query(`select public.link_portal_account($1, $2)`, [studentLogin, pupil.id]);
  check(
    "a manager cannot turn a staff account into a portal account",
    await blocked(() => query(`select public.link_portal_account($1, $2)`, [teacherUser, sibling.id])),
  );
});
const linked = await one(
  `select (select role from public.profiles where id = $1) as role, (select profile_id from public.students where id = $2) as profile_id`,
  [studentLogin, pupil.id],
);
check("the portal invite links and activates the student account", linked.role === "student" && linked.profile_id === studentLogin);

// The office corrects a mistyped email by replacing the account (invitePortal): whoever owned the old address must lose everything.
const wrongLogin = await makeUser("mistyped@test.local", null);
const rightLogin = await makeUser("corrected@test.local", null);
await as(manager, () => query(`select public.link_portal_account($1, $2)`, [wrongLogin, sibling.id]));
await as(manager, async () => {
  check("a student cannot have two accounts", await blocked(() => query(`select public.link_portal_account($1, $2)`, [rightLogin, sibling.id])));
});
await query(`delete from auth.users where id = $1`, [wrongLogin]);
await as(wrongLogin, async () => {
  check("a replaced account sees nothing, even with a live token", (await query(`select * from public.portal_me()`).catch(() => [])).length === 0);
});
await as(manager, () => query(`select public.link_portal_account($1, $2)`, [rightLogin, sibling.id]));
await as(rightLogin, async () => {
  const [me] = await query(`select * from public.portal_me()`);
  check("the corrected account opens the same student", me?.student_id === sibling.id);
});

await as(stranger, async () => {
  check("an account the office did not invite sees nothing", (await query(`select * from public.portal_me()`).catch(() => [])).length === 0);
});

await as(studentLogin, async () => {
  const [me] = await query(`select * from public.portal_me()`);
  check("a student sees their own portal profile with XP", me?.kind === "student" && me.student_id === pupil.id && me.xp > 0, JSON.stringify(me));
  const schedule = await query(`select * from public.portal_schedule($1, current_date - 30, current_date + 7)`, [pupil.id]);
  check("a student sees their timetable", schedule.length > 0 && !("hourly_rate" in schedule[0]));
  check("a student cannot open another student", await blocked(() => query(`select * from public.portal_results($1)`, [sibling.id])));
  check(
    "a student reads no business table directly",
    (await count("public.payments")) + (await count("public.students")) + (await count("public.xp_events")) === 0,
  );
  check(
    "a student cannot write XP",
    await blocked(() => query(`insert into public.xp_events (student_id, source, ref_id, points) values ($1, 'teacher_award', 'x', 500)`, [pupil.id])),
  );
  await query(`select public.portal_save_profile('Ану', 'fox', 'IELTS 7.0', array['music'], null, true)`);
  await query(`select public.portal_save_profile('Ану', 'fox', 'IELTS 7.0', array['music'], null, true)`);
  const profileXp = await query(`select * from public.portal_xp($1, 100) where label = 'Профайлаа бөглөсөн'`, [pupil.id]);
  check("completing the profile gives XP once", profileXp.length === 1);
  const board = await query(`select * from public.portal_leaderboard($1)`, [pupil.id]);
  check("the class leaderboard includes the student and hides full names", board.some((r) => r.is_me) && board.every((r) => r.display_name.length <= 42));
});

// Learning tools: daily words, homework, requests to the office, the course plan.
check("the seed set homework and hand-ins", (await count("public.homework")) > 50 && (await count("public.homework_submissions")) > 200);
const deck = await one(`select id from public.vocab_decks order by created_at limit 1`);
check("the starter deck has 150 words over 3 days", (await one(`select count(*)::int as n, max(day_no)::int as days from public.vocab_words`)).n === 150);
await query(`update public.courses set vocab_deck_id = $1 where id = (select course_id from public.groups where id = $2)`, [deck.id, pupil.group_id]);
// A running class with homework that neither the pupil attends nor the test teacher teaches (not even as a substitute).
const otherGroup = await one(
  `select g.id from public.groups g
   where g.status = 'active' and g.teacher_id <> $2 and exists (select 1 from public.homework h where h.group_id = g.id)
     and not exists (select 1 from public.enrollments e where e.group_id = g.id and e.student_id = $1)
     and not exists (select 1 from public.class_sessions s where s.group_id = g.id and s.teacher_id = $2)
   limit 1`,
  [pupil.id, teacher.id],
);
const otherHomework = await one(`select id from public.homework where group_id = $1 limit 1`, [otherGroup.id]);
// The seed's hand-ins are random, so the pupil may already have handed in everything due: give them one open homework.
await query(
  `insert into public.homework (group_id, title, skill, due_at, max_score)
   values ($1, 'Check: open homework', 'writing', now() + interval '2 days', 9)`,
  [pupil.group_id],
);
let leaveId;
await as(studentLogin, async () => {
  const [plan] = await query(`select * from public.portal_vocab_plan()`);
  check("a student sees today's word plan", plan?.day_no === 1 && plan.words_per_day === 50 && plan.streak === 0, JSON.stringify(plan));
  const words = await query(`select * from public.portal_vocab_words(1)`);
  check("today has 50 words, none studied yet", words.length === 50 && words.every((w) => w.known === null));
  check("tomorrow's words are not open yet", await blocked(() => query(`select * from public.portal_vocab_words(2)`)));
  const later = await one(`select id from public.vocab_words where deck_id = $1 and day_no = 2 limit 1`, [deck.id]).catch(() => null);
  check(
    "a word of a future day cannot be marked",
    later === null || (await blocked(() => query(`select * from public.portal_vocab_mark($1, true)`, [later.id]))),
  );
  let last;
  for (const w of words) [last] = await query(`select * from public.portal_vocab_mark($1, true)`, [w.word_id]);
  check("knowing every word finishes the day", last.completed && last.just_completed && last.streak === 1, JSON.stringify(last));
  const [again] = await query(`select * from public.portal_vocab_mark($1, true)`, [words[0].word_id]);
  check("finishing a day again gives nothing new", again.completed && !again.just_completed);
  check(
    "a finished day gives XP once",
    (await query(`select * from public.portal_xp($1, 100) where label = 'Өдрийн үгээ цээжилсэн'`, [pupil.id])).length === 1,
  );
  const [after] = await query(`select * from public.portal_vocab_plan()`);
  check("the plan counts known words and finished days", after.words_known === 50 && after.days_done === 1, JSON.stringify(after));

  const grown = await query(`select * from public.portal_word_growth()`);
  check("words learned today are on today's date", grown.length === 1 && grown[0].learned === 50, JSON.stringify(grown));
  const stages = await query(`select * from public.portal_stages()`);
  check(
    "a student sees how much of each stage is behind them",
    stages.length > 0 && stages.every((s) => s.lessons > 0 && s.held <= s.lessons && s.missed <= s.held),
    JSON.stringify(stages),
  );

  const homework = await query(`select * from public.portal_homework()`);
  check("a student sees their class homework", homework.length > 0, `${homework.length}`);
  const open = homework.find((h) => new Date(h.due_at) > new Date() && h.status === null);
  const marked = homework.find((h) => h.status === "reviewed");
  if (open) {
    const homeworkXp = async () => (await query(`select * from public.portal_xp($1, 100) where label = 'Даалгавраа хугацаандаа илгээсэн'`, [pupil.id])).length;
    const before = await homeworkXp();
    check("handing in on time counts as on time", (await one(`select public.portal_submit_homework($1, 'My answer', null) as ok`, [open.id])).ok === true);
    await query(`select public.portal_submit_homework($1, 'My better answer', 'https://docs.google.com/document/d/x')`, [open.id]);
    const [item] = await query(`select * from public.portal_homework_item($1)`, [open.id]);
    check("a hand-in can be replaced until it is marked", item.answer === "My better answer" && item.status === "submitted" && item.can_submit);
    check("handing in on time gives XP once per homework", (await homeworkXp()) === before + 1);
  } else check("an open homework exists for the student", false);
  if (marked)
    check("a marked homework cannot be handed in again", await blocked(() => query(`select public.portal_submit_homework($1, 'x', null)`, [marked.id])));
  check("a link must be https", await blocked(() => query(`select public.portal_submit_homework($1, null, 'http://x.test')`, [open?.id])));
  check(
    "a student cannot hand in another class's homework",
    await blocked(() => query(`select public.portal_submit_homework($1, 'x', null)`, [otherHomework.id])),
  );
  check("a student cannot open another class's homework", (await query(`select * from public.portal_homework_item($1)`, [otherHomework.id])).length === 0);

  leaveId = (await one(`select public.portal_create_request('leave', current_date + 1, current_date + 7, 'Эмнэлэгт үзүүлнэ') as id`)).id;
  check(
    "a password reset is not requested from inside the portal",
    await blocked(() => query(`select public.portal_create_request('password_reset', null, null, 'reset me')`)),
  );
  check("leave needs an end date", await blocked(() => query(`select public.portal_create_request('leave', current_date, null, 'Ажилтай')`)));
  const extra = (await one(`select public.portal_create_request('certificate', null, null, 'Сурч буйг нотлох тодорхойлолт') as id`)).id;
  await query(`select public.portal_cancel_request($1)`, [extra]);
  check("a pending request can be cancelled once", await blocked(() => query(`select public.portal_cancel_request($1)`, [extra])));
  for (let i = 0; i < 4; i++) await query(`select public.portal_create_request('other', null, null, 'Асуулт ' || $1)`, [String(i)]);
  check("at most 5 pending requests", await blocked(() => query(`select public.portal_create_request('other', null, null, 'Too many')`)));
  const requests = await query(`select * from public.portal_requests()`);
  check("a student sees their own requests", requests.length === 6 && requests.some((r) => r.status === "cancelled"));
  const courses = await query(`select * from public.portal_courses()`);
  check("a student sees their course plan", courses.length > 0 && courses[0].lessons_total > 0, JSON.stringify(courses[0]));
  check(
    "a student reads none of the new tables directly",
    (await count("public.homework")) +
      (await count("public.homework_submissions")) +
      (await count("public.student_requests")) +
      (await count("public.vocab_words")) ===
      0,
  );
});

const totalHomework = await count("public.homework");
await as(teacherUser, async () => {
  const seen = await count("public.homework");
  check("a teacher sees only their classes' homework", seen > 0 && seen < totalHomework, `${seen} of ${totalHomework}`);
  const added = await query(
    `insert into public.homework (group_id, title, skill, due_at, max_score)
     values ($1, 'Essay', 'writing', now() + interval '3 days', 9) returning created_by`,
    [pupil.group_id],
  );
  check("a teacher sets homework for their own class, as its author", added[0]?.created_by === teacherUser);
  check(
    "a teacher cannot set homework for another class",
    await blocked(() => query(`insert into public.homework (group_id, title, due_at) values ($1, 'x', now())`, [otherGroup.id])),
  );
  const mine = await one(`select s.id from public.homework_submissions s join public.homework h on h.id = s.homework_id where h.group_id = $1 limit 1`, [
    pupil.group_id,
  ]);
  await query(`select public.review_homework($1, 7, 'Сайн')`, [mine.id]);
  check(
    "a teacher marks a hand-in of their class",
    (await one(`select status from public.homework_submissions where id = $1`, [mine.id])).status === "reviewed",
  );
  check("a score above the maximum is refused", await blocked(() => query(`select public.review_homework($1, 50, null)`, [mine.id])));
  check("a teacher cannot edit a hand-in directly", await blocked(() => query(`update public.homework_submissions set score = 9 where id = $1`, [mine.id])));
  check("a teacher sees the leave request of their student", (await query(`select id from public.student_requests where id = $1`, [leaveId])).length === 1);
  check(
    "a teacher sees no certificate or other requests",
    (await query(`select id from public.student_requests where kind not in ('leave', 'makeup')`)).length === 0,
  );
  check("a teacher cannot answer requests", await blocked(() => query(`select public.handle_student_request($1, 'approved', null)`, [leaveId])));
});
const otherSubmission = await one(
  `select s.id from public.homework_submissions s join public.homework h on h.id = s.homework_id where h.group_id = $1 limit 1`,
  [otherGroup.id],
);
await as(teacherUser, async () => {
  check("a teacher cannot mark another class's hand-in", await blocked(() => query(`select public.review_homework($1, 5, 'x')`, [otherSubmission.id])));
});
const upcoming = await one(
  `select count(*)::int as n from public.class_sessions s where s.group_id = $1 and s.status <> 'cancelled'
     and s.starts_at >= ((current_date + 1)::timestamp at time zone 'Asia/Ulaanbaatar')
     and s.starts_at < ((current_date + 8)::timestamp at time zone 'Asia/Ulaanbaatar')`,
  [pupil.group_id],
);
await as(manager, async () => {
  await query(`select public.handle_student_request($1, 'approved', 'Зөвшөөрлөө')`, [leaveId]);
  const excused = await one(`select count(*)::int as n from public.attendance where student_id = $1 and note = 'Чөлөөний хүсэлт зөвшөөрсөн'`, [pupil.id]);
  check("an approved leave excuses the lessons in those days", excused.n === upcoming.n && upcoming.n > 0, `${excused.n} of ${upcoming.n}`);
  check("a request is answered only once", await blocked(() => query(`select public.handle_student_request($1, 'rejected', null)`, [leaveId])));
});
await as(studentLogin, async () => {
  const [leave] = await query(`select * from public.portal_requests() where id = $1`, [leaveId]);
  check("the student sees the office's answer", leave.status === "approved" && leave.response === "Зөвшөөрлөө");
});

// The teacher's area: every class they teach, and how each student of one class is doing.
await as(teacherUser, async () => {
  const classes = await query(`select * from public.teacher_classes()`);
  const own = await query(`select id from public.groups where teacher_id = $1 and status in ('planned', 'active')`, [teacher.id]);
  check("a teacher lists all their current classes", own.length > 0 && classes.filter((c) => c.is_own).length === own.length, `${classes.length} classes`);
  const progress = await query(`select * from public.class_progress($1)`, [pupil.group_id]);
  const row = progress.find((r) => r.student_id === pupil.id);
  check("class progress has homework, words and XP per student", row?.xp > 0 && row.words_known === 50 && row.homework_set > 0, JSON.stringify(row));
  check("class progress shows the last seven days of words", row?.word_week.length === 7 && row.word_week[6] === true && row.word_streak === 1);
  const [plan] = await query(`select * from public.class_word_plan($1)`, [pupil.group_id]);
  check("a class has its word plan", plan?.day_no === 1 && plan.days_loaded === 3, JSON.stringify(plan));
  const words = await query(`select * from public.class_words($1, 1)`, [pupil.group_id]);
  check("class words count who knows each", words.length === 50 && words.every((w) => w.known >= 1));
  const homework = await query(`select * from public.teacher_homework()`);
  check(
    "a teacher lists the homework of their own classes",
    homework.some((h) => h.group_id === pupil.group_id),
    `${homework.length}`,
  );
  const handedIn = (await query(`select * from public.teacher_homework($1)`, [pupil.group_id])).find((h) => h.submitted > 0);
  const board = await query(`select * from public.homework_board($1)`, [handedIn.id]);
  check("the homework board lists the class and its hand-ins", board.length >= handedIn.submitted && board.some((b) => b.submission_id), `${board.length}`);
  const lessons = await query(`select * from public.class_lessons($1)`, [pupil.group_id]);
  check("a class lists its lessons with their registers", lessons.some((l) => l.marked > 0) && lessons.every((l) => l.attended <= l.marked));
  check("another class's lessons are refused", await blocked(() => query(`select * from public.class_lessons($1)`, [otherGroup.id])));
  check("another class's progress is refused", await blocked(() => query(`select * from public.class_progress($1)`, [otherGroup.id])));
  check("another class's words are refused", await blocked(() => query(`select * from public.class_words($1, 1)`, [otherGroup.id])));
  check("another class's homework is refused", await blocked(() => query(`select * from public.teacher_homework($1)`, [otherGroup.id])));
  check("another class's homework board is refused", await blocked(() => query(`select * from public.homework_board($1)`, [otherHomework.id])));
});
await as(studentLogin, async () => {
  check("a student cannot open class progress", await blocked(() => query(`select * from public.class_progress($1)`, [pupil.group_id])));
  check("a student cannot open a homework board", await blocked(() => query(`select * from public.homework_board($1)`, [otherHomework.id])));
  check("a student has no classes to teach", (await query(`select * from public.teacher_classes()`)).length === 0);
});

// Retired roles: nobody can be given 'accountant' or 'parent', and the portal has no payment data.
check("the accountant role can no longer be given", await blocked(() => makeUser("new-accountant@test.local", "accountant")));
check("the parent role can no longer be given", await blocked(() => makeUser("new-parent@test.local", "parent")));
await as(admin, async () => {
  check("an admin cannot make someone an accountant", await blocked(() => query(`update public.profiles set role = 'accountant' where id = $1`, [manager])));
});
check(
  "the portal has no payment functions",
  (await one(`select to_regprocedure('public.portal_balances(uuid)') is null and to_regprocedure('public.portal_payments(uuid)') is null as ok`)).ok,
);

await as(teacherUser, async () => {
  const total = await one(`select public.award_xp($1, 10, 'Сайн оролцоо') as xp`, [pupil.id]);
  check("a teacher awards XP to their own student", Number(total.xp) > 0);
  check("an award is capped at 20 XP", await blocked(() => query(`select public.award_xp($1, 25, 'Хэт их')`, [pupil.id])));
  await query(`select public.award_xp($1, 20, 'Дахин')`, [pupil.id]);
  await query(`select public.award_xp($1, 20, 'Дахин')`, [pupil.id]);
  check("at most 50 XP per student per day from one teacher", await blocked(() => query(`select public.award_xp($1, 5, 'Илүү')`, [pupil.id])));
  const stranger = await one(
    `select id from public.students s where not exists (
    select 1 from public.enrollments e join public.groups g on g.id = e.group_id where e.student_id = s.id and g.teacher_id = $1) limit 1`,
    [teacher.id],
  );
  await db.exec("set role authenticated");
  check("a teacher cannot award another teacher's student", await blocked(() => query(`select public.award_xp($1, 5, 'Үгүй')`, [stranger.id])));
});

// Attendance turns into XP (and back) through the trigger, only for lessons that already started.
// Every past lesson in the seed is marked, so clear one mark first (as the system) and mark it again as the teacher.
const openLesson = await one(`select s.id from public.class_sessions s where s.group_id = $1 and s.starts_at <= now() order by s.starts_at desc limit 1`, [
  pupil.group_id,
]);
if (openLesson) await query(`delete from public.attendance where session_id = $1 and student_id = $2`, [openLesson.id, pupil.id]);
if (openLesson) {
  await as(teacherUser, async () => {
    await query(`insert into public.attendance (session_id, student_id, status) values ($1, $2, 'present')`, [openLesson.id, pupil.id]);
  });
  const earned = await one(`select count(*)::int as n from public.xp_events where student_id = $1 and ref_id = $2 and source = 'attendance_present'`, [
    pupil.id,
    openLesson.id,
  ]);
  await as(teacherUser, async () => {
    await query(`update public.attendance set status = 'absent' where session_id = $1 and student_id = $2`, [openLesson.id, pupil.id]);
  });
  const removed = await one(`select count(*)::int as n from public.xp_events where student_id = $1 and ref_id = $2`, [pupil.id, openLesson.id]);
  check("marking present gives XP and marking absent takes it back", earned.n === 1 && removed.n === 0);
} else {
  check("found an unmarked started lesson for the XP trigger test", false);
}

// The information officer: reception and admissions, no money and no pay.
const info = await makeUser("info@test.local", "info");
await as(info, async () => {
  check("info sees admissions", (await count("public.leads")) > 0);
  check("info can record a lead", (await query(`insert into public.leads (full_name, phone) values ('Test', '99001122') returning id`)).length === 1);
  check("info cannot delete a lead", (await query(`delete from public.leads where full_name = 'Test' returning id`)).length === 0);
  check(
    "info can register a student",
    (await query(`insert into public.students (first_name, last_name) values ('Шинэ', 'Сурагч') returning id`)).length === 1,
  );
  check("info sees classes and the timetable", (await count("public.groups")) === total.groups && (await count("public.class_sessions")) > 0);
  check(
    "info sees no money, pay or accounts",
    (await count("public.payments")) + (await count("public.expenses")) + (await count("public.teachers")) + (await count("public.audit_log")) === 0,
  );
  const named = await one(`select count(*)::int as n from public.group_overview where teacher_name is not null`);
  check("info sees teacher names on classes (without the teachers table)", named.n > 0);
  check("teacher_names lists every teacher", (await query(`select * from public.teacher_names()`)).length === 10);
  check(
    "info cannot enrol (tuition is the office's job)",
    await blocked(() => query(`insert into public.enrollments (student_id, group_id, tuition) values ($1, $2, 1)`, [pupil.id, pupil.group_id])),
  );
});
await as(student, async () => check("a portal user gets no teacher names", (await query(`select * from public.teacher_names()`)).length === 0));

// The director's dashboard: this month so far against the same days of last month.
const KPIS_THIS_MONTH = `select * from public.director_kpis(
  date_trunc('month', current_date)::date, current_date,
  (date_trunc('month', current_date) - interval '1 month')::date, (current_date - interval '1 month')::date)`;
await as(director, async () => {
  const t0 = Date.now();
  const kpis = await query(KPIS_THIS_MONTH);
  const byMetric = Object.fromEntries(kpis.map((k) => [k.metric, k]));
  check(
    "director_kpis returns every figure with a previous period",
    kpis.length === 15 && Number(byMetric.revenue.previous_value) > 0 && Number(byMetric.active_students.current_value) > 0,
    `${kpis.length} metrics in ${Date.now() - t0} ms`,
  );
  check("director_monthly has 12 months", (await query(`select * from public.director_monthly(12)`)).length === 12);
  const branches = await query(`select * from public.director_branches(date_trunc('month', current_date)::date, current_date)`);
  check("director_branches compares every branch", branches.length === 2, branches.map((b) => `${b.branch}: ${b.revenue}`).join("; "));
  const watched = await query(`select * from public.director_classes()`);
  const running = await one(`select count(*)::int as n from public.groups where status = 'active'`);
  check(
    "the director sees how every running class is doing",
    watched.length === running.n && watched.every((c) => c.weeks.length === 8) && watched.some((c) => Number(c.attendance_now) > 0),
    `${watched.length} classes`,
  );
  const duties = await query(`select * from public.director_teachers(current_date - 29, current_date)`);
  check("the director sees what each teacher left undone", duties.length === 10, `${duties.length} teachers`);
});
await as(teacherUser, async () => {
  check("a teacher cannot watch the other classes", (await query(`select * from public.director_classes()`)).length === 0);
  const kpis = await query(KPIS_THIS_MONTH);
  const revenue = kpis.find((k) => k.metric === "revenue");
  check("a teacher calling director_kpis sees no money (RLS)", Number(revenue.current_value) === 0 && Number(revenue.previous_value) === 0);
});

// Teachers' logins: only the engineer opens, changes or closes one, and says which teacher it is.
const newTeacherLogin = await makeUser("new-teacher@test.local", null);
const newOfficeLogin = await makeUser("new-office@test.local", null);
const freeTeacher = await one(`select id from public.teachers where profile_id is null limit 1`);
for (const [label, user] of [
  ["admin", admin],
  ["director", director],
]) {
  await as(user, async () => {
    const open = () => query(`update public.profiles set role = 'teacher', is_active = true where id = $1`, [newTeacherLogin]);
    check(`${label} cannot open a teacher's login`, await blocked(open));
    check(`${label} cannot close a teacher's login`, await blocked(() => query(`update public.profiles set is_active = false where id = $1`, [teacherUser])));
    const link = () => query(`update public.teachers set profile_id = $1 where id = $2`, [newTeacherLogin, freeTeacher.id]);
    check(`${label} cannot choose a teacher's login`, await blocked(link));
  });
}
await as(admin, async () => {
  const office = await query(`update public.profiles set role = 'info', is_active = true where id = $1 returning role`, [newOfficeLogin]);
  check("admin still opens logins for the office staff", office.length === 1);
  check(
    "admin still edits a teacher's record",
    (await query(`update public.teachers set phone = '99112233' where id = $1 returning id`, [freeTeacher.id])).length === 1,
  );
});
await as(engineer, async () => {
  await query(`update public.profiles set role = 'teacher', is_active = true where id = $1`, [newTeacherLogin]);
  await query(`select public.system_link_teacher($1, $2)`, [newTeacherLogin, freeTeacher.id]);
  const [opened] = await query(`select id from public.system_teachers() where profile_id = $1`, [newTeacherLogin]);
  check("the engineer opens a teacher's login", opened?.id === freeTeacher.id);
});
await as(newTeacherLogin, async () => {
  check("the new teacher sees only their own record", (await count("public.teachers")) === 1);
});

// Class teachers register the students of their own class; the office opens classes.
const ownClass = await one(
  `select g.id, g.capacity, c.price from public.groups g join public.courses c on c.id = g.course_id
   where g.teacher_id = $1 and g.status = 'active' order by g.code limit 1`,
  [teacher.id],
);
const otherClass = await one(`select id from public.groups where teacher_id <> $1 and status = 'active' limit 1`, [teacher.id]);
await query(`update public.groups set capacity = (select count(*) from public.enrollments where group_id = $1 and status = 'active') + 1 where id = $1`, [
  ownClass.id,
]);
const kidLogin = await makeUser("new-pupil@test.local", null);
const lateLogin = await makeUser("late-pupil@test.local", null);
const register = (group, login) => query(`select public.register_class_student($1, $2) as id`, [group, login]);
await as(teacherUser, async () => {
  check("a teacher cannot register a student in another class", await blocked(() => register(otherClass.id, kidLogin)));
  check("a teacher cannot see who signs in from another class", await blocked(() => query(`select * from public.class_access($1)`, [otherClass.id])));
  check("a teacher cannot register a staff account", await blocked(() => register(ownClass.id, admin)));
  const [{ id }] = await register(ownClass.id, kidLogin);
  const row = (await query(`select * from public.class_access($1)`, [ownClass.id])).find((r) => r.student_id === id);
  check("a class teacher registers a student who can sign in", row?.login_email === "new-pupil@test.local" && row.login_active, JSON.stringify(row));
  check("a full class takes nobody else", await blocked(() => register(ownClass.id, lateLogin)));
  check("a teacher cannot enrol past the functions", await blocked(() => query(`insert into public.students (first_name, last_name) values ('a', 'b')`)));
  const stranger = await one(`select s.id from public.class_access($1) a join public.students s on s.id = a.student_id where a.profile_id is null limit 1`, [
    ownClass.id,
  ]);
  await query(`select public.link_portal_account($1, $2)`, [lateLogin, stranger.id]);
  check("a class teacher gives a student already in the class access", true);
});
const kid = await one(`select e.tuition from public.enrollments e join public.students s on s.id = e.student_id where s.profile_id = $1`, [kidLogin]);
check("the new student owes the course price", Number(kid.tuition) === Number(ownClass.price));
await as(kidLogin, async () => {
  check("the new student opens their class", (await query(`select * from public.portal_courses()`)).length === 1);
  const details = (age, gender = "female", phone = "+976 9911-2233") =>
    query(`select public.portal_save_details('Бат', 'Номин', $1, $2, $3)`, [age, gender, phone]);
  const before = await one(`select * from public.portal_me()`);
  check("a new student is asked who they are", before.details_needed === true && before.first_name === "new-pupil", JSON.stringify(before));
  check("and for their phone", before.phone_needed === true && before.phone === null, JSON.stringify(before));
  const onBoard = async () => (await query(`select * from public.portal_leaderboard($1)`, [before.student_id])).some((r) => r.is_me);
  check("classmates see nobody who has no name yet", !(await onBoard()));
  check("age and gender must make sense", (await blocked(() => details(2))) && (await blocked(() => details(15, "x"))));
  check("the first visit needs a phone", (await blocked(() => details(15, "female", ""))) && (await blocked(() => details(15, "female", "12345"))));
  await details(15);
  check("and then joins the class list", await onBoard());
  const after = await one(`select * from public.portal_me()`);
  check(
    "the student gives their own name once",
    !after.details_needed && after.last_name === "Бат" && (await blocked(() => details(16))),
    JSON.stringify(after),
  );
  check("the phone is kept as eight digits", after.phone === "99112233" && !after.phone_needed, JSON.stringify(after));
  check("a phone must be eight digits", await blocked(() => query(`select public.portal_save_phone('9911')`)));
  const [{ portal_save_phone: saved }] = await query(`select public.portal_save_phone('8811 4455')`);
  check("the student changes their own phone", saved === "88114455" && (await one(`select * from public.portal_me()`)).phone === "88114455");
});
check(
  "the office sees the number the student gave",
  (await one(`select s.phone from public.students s where s.profile_id = $1`, [kidLogin])).phone === "88114455",
);
await as(admin, async () => {
  check("staff have no student number to change", await blocked(() => query(`select public.portal_save_phone('99001122')`)));
});
await as(admin, () => query(`update public.profiles set is_active = false where id = $1`, [kidLogin]));
await as(teacherUser, async () => {
  const closed = (await query(`select * from public.class_access($1)`, [ownClass.id])).find((r) => r.profile_id === kidLogin);
  const reopen = () => query(`select public.link_portal_account($1, $2)`, [kidLogin, closed.student_id]);
  check("a teacher cannot reopen an account the office closed", !closed.login_active && (await blocked(reopen)));
});
const { id: courseId } = await one(`select id from public.courses limit 1`);
const nextTeacher = await one(`select id from public.teachers where id <> $1 limit 1`, [teacher.id]);
const newClasses = (codes, stageTeacher = nextTeacher.id) =>
  JSON.stringify(
    codes.map((code, i) => ({
      ...{ code, course_id: courseId, start_date: "2027-01-04", end_date: "2027-01-31", weekdays: [1, 3, 5] },
      ...{ start_time: `${String(5 + i).padStart(2, "0")}:00`, end_time: `${String(5 + i).padStart(2, "0")}:50` },
      ...{ capacity: 12, status: "planned" },
      stages: [
        { name: "Grammar", start_date: "2027-01-04", end_date: "2027-01-17", teacher_id: stageTeacher },
        { name: "IELTS", start_date: "2027-01-18", end_date: "2027-01-31", teacher_id: null },
      ],
    })),
  );
await as(manager, async () => {
  check("the office opens several classes at once", (await one(`select public.open_classes($1::jsonb) as n`, [newClasses(["7А анги", "7Б анги"])])).n === 2);
  check("classes open together or not at all", await blocked(() => query(`select public.open_classes($1::jsonb)`, [newClasses(["8А анги", "7А анги"])])));
});
check("no class is left half opened", (await one(`select count(*)::int as n from public.groups where code = '8А анги'`)).n === 0);
check(
  "a new class has its lessons",
  (await one(`select count(*)::int as n from public.class_sessions s join public.groups g on g.id = s.group_id where g.code = '7А анги'`)).n === 12,
);
const staged = await one(`select id, teacher_id from public.groups where code = '7А анги'`);
check("a class starts with its first stage's teacher", staged.teacher_id === nextTeacher.id);
const lessonTeachers = async () =>
  (await query(`select teacher_id, count(*)::int as n from public.class_sessions where group_id = $1 group by 1 order by 1 nulls last`, [staged.id]))
    .map((r) => `${r.teacher_id === teacher.id ? "second" : r.teacher_id ? "first" : "nobody"} ${r.n}`)
    .toSorted()
    .join();
check("each stage's lessons have its own teacher", (await lessonTeachers()) === "first 6,nobody 6", await lessonTeachers());
await as(teacherUser, async () => {
  check("a teacher cannot take a stage", await blocked(() => query(`select public.assign_stage($1, 2, $2)`, [staged.id, teacher.id])));
});
await as(manager, () => query(`select public.assign_stage($1, 2, $2)`, [staged.id, teacher.id]));
check("giving a stage to a teacher moves its lessons", (await lessonTeachers()) === "first 6,second 6", await lessonTeachers());
await as(teacherUser, async () => {
  const row = (await query(`select * from public.teacher_classes()`)).find((c) => c.id === staged.id);
  check("the teacher of a later stage already has the class as their own", row?.is_own === true);
  check("and can register its students", (await query(`select * from public.class_access($1)`, [staged.id])).length === 0);
});
await query(`update public.class_stages set start_date = start_date - 60, end_date = end_date - 60 where group_id = $1`, [staged.id]);
await query(`select private.hand_over_classes()`);
const handed = await one(`select teacher_id from public.groups where id = $1`, [staged.id]);
const reached = await one(
  `select teacher_id from public.class_stages
   where group_id = $1 and start_date <= (now() at time zone 'Asia/Ulaanbaatar')::date order by position desc limit 1`,
  [staged.id],
);
check("a class passes to the teacher of the stage it has reached", handed.teacher_id === reached.teacher_id);
await as(manager, async () => {
  check("a teacher is in one class at a time", await blocked(() => query(`select public.open_classes($1::jsonb)`, [newClasses(["7В анги", "7Г анги"])])));
});
await as(teacherUser, async () => {
  check("a teacher cannot open a colleague's class", await blocked(() => query(`select public.open_classes($1::jsonb)`, [newClasses(["9А анги"])])));
  check("a teacher opens their own class", (await one(`select public.open_classes($1::jsonb) as n`, [newClasses(["9А анги"], teacher.id)])).n === 1);
});
const own9 = await one(`select id from public.groups where code = '9А анги'`);
const change = (group, code, days, from, to) => query(`select public.update_class($1, $2, $3, $4, $5)`, [group, code, days, from, to]);
const lessonsOf = async (group) =>
  (
    await query(
      `select distinct extract(isodow from starts_at at time zone 'Asia/Ulaanbaatar')::int as d, (starts_at at time zone 'Asia/Ulaanbaatar')::time::text as t
       from public.class_sessions where group_id = $1 order by 1`,
      [group],
    )
  )
    .map((r) => `${r.d} ${r.t.slice(0, 5)}`)
    .join();
await as(teacherUser, async () => {
  await change(own9.id, "9А шинэ", [2, 4], "06:10", "07:00");
  check("a teacher cannot change a colleague's class", await blocked(() => change(otherClass.id, "x", [2], "05:00", "05:50")));
});
check("a changed class has its lessons at the new time", (await lessonsOf(own9.id)) === "2 06:10,4 06:10", await lessonsOf(own9.id));

// The office moves a student: tuition and payments go along, the old class keeps the history.
const mover = await one(
  `select e.student_id, e.group_id, b.due, b.paid from public.enrollments e join public.enrollment_balances b on b.enrollment_id = e.id
   join public.groups g on g.id = e.group_id where e.status = 'active' and g.status = 'active' and b.paid > 0
     and g.capacity >= (select count(*) from public.enrollments o where o.group_id = g.id and o.status = 'active') order by g.code, e.id limit 1`,
);
const move = (from, to) => query(`select public.transfer_students(array[$1]::uuid[], $2, $3)`, [mover.student_id, from, to]);
await as(teacherUser, async () => check("a teacher cannot transfer students", await blocked(() => move(mover.group_id, own9.id))));
await as(manager, async () => {
  await move(mover.group_id, own9.id);
  const moved = await one(`select b.due, b.paid, b.status from public.enrollment_balances b where b.student_id = $1 and b.group_id = $2`, [
    mover.student_id,
    own9.id,
  ]);
  check("a transferred student owes and has paid the same", moved.due === mover.due && moved.paid === mover.paid, JSON.stringify([mover, moved]));
  const left = await one(`select status from public.enrollments where student_id = $1 and group_id = $2`, [mover.student_id, mover.group_id]);
  check("the old class keeps them as transferred", left.status === "transferred");
  await move(own9.id, mover.group_id);
  check("a student can come back", (await count("public.transfers")) === 2);
});

// The engineer's console.
await query(`insert into auth.sessions (user_id) values ($1), ($1)`, [teacherUser]);
await as(engineer, async () => {
  const overview = await one(`select * from public.system_overview()`);
  check("engineer reads the system overview", overview.accounts_total >= 7 && overview.tables_without_rls === 0, JSON.stringify(overview));
  const accounts = await query(`select * from public.system_accounts()`);
  check("engineer lists every account without secrets", accounts.length >= 7 && !Object.keys(accounts[0]).some((k) => /password_hash|token/.test(k)));
  const audit = await query(`select * from public.system_audit(50)`);
  check("audit metadata has field names but no values", audit.length > 0 && audit.every((r) => Array.isArray(r.fields) && !("changes" in r)));
  const usage = await one(`select * from public.system_usage()`);
  check(
    "engineer reads what the project uses",
    Number(usage.database_bytes) > 1e6 && usage.students > 0 && Number(usage.cache_bytes) > 0,
    JSON.stringify(usage),
  );
  check("the first day's usage is already recorded", (await query(`select * from public.system_usage_history(90)`)).length === 1);
  check("engineer sees how tables connect", (await query(`select * from public.system_links()`)).length > 20);
  check("system tables report RLS on every table", (await query(`select * from public.system_tables() where not rls_enabled`)).length === 0);
  check("system timeline covers 14 days", (await query(`select * from public.system_error_timeline(14)`)).length === 14);
  check("engineer can end another account's sessions", (await one(`select public.system_revoke_sessions($1) as n`, [teacherUser])).n === 2);

  // Giving a teacher access joins their account to their teacher record, without showing the engineer anything but names.
  const records = await query(`select * from public.system_teachers()`);
  check("engineer sees teachers' names only", records.length > 1 && Object.keys(records[0]).join() === "id,full_name,profile_id");
  const linked = async () => (await query(`select id from public.system_teachers() where profile_id = $1`, [teacherUser])).map((r) => r.id).join();
  const other = records.find((r) => !r.profile_id);
  await query(`select public.system_link_teacher($1, $2)`, [teacherUser, other.id]);
  check("engineer moves a teacher's account to another record", (await linked()) === other.id);
  check(
    "only a teacher's account can be linked, and to a free record",
    (await blocked(() => query(`select public.system_link_teacher($1, $2)`, [manager, teacher.id]))) &&
      (await blocked(() => query(`select public.system_link_teacher($1, $2)`, [manager, other.id]))),
  );
  await query(`select public.system_link_teacher($1)`, [teacherUser]);
  check("engineer unlinks a teacher's account", (await linked()) === "");
  await query(`select public.system_link_teacher($1, $2)`, [teacherUser, teacher.id]);
});
for (const [label, user] of [
  ["director", director],
  ["admin", admin],
  ["teacher", teacherUser],
]) {
  await as(user, async () => {
    check(`${label} cannot open the technical console`, await blocked(() => query(`select * from public.system_overview()`)));
    check(`${label} cannot read the project's usage`, await blocked(() => query(`select * from public.system_usage()`)));
    check(`${label} cannot link teacher accounts`, await blocked(() => query(`select public.system_link_teacher($1)`, [teacherUser])));
  });
}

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
