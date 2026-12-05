@apps/dotood/AGENTS.md

# EAM ERP

ERP for The English Academy of Mongolia (Монголын Англи Хэлний Академи): an English academy in Ulaanbaatar with one branch and one programme
of six months (1.5 of grammar, 1.5 of academic reading, 3 of IELTS), whose parts are also sold alone. Staff use the ERP to run admissions,
classes, teacher schedules and paid hours, tuition, attendance, exam results and reports. The director has a figures dashboard, the engineer a
technical console (`/system`), and students a portal with their timetable, attendance, results and XP (no payments).

## Roles and where they live

One sign-in page. Each role lands on its own home (`homeFor` in `@eam/core`) and works only in its own area: the proxy sends `/` and
`/login` straight to the home from the token, every page checks the role again from the database (`requireRole`, which sends anyone
else back to their own home with a notice), and RLS guards the rows.

| #   | Area                | Role(s)            | Home        | Folder                                  |
| --- | ------------------- | ------------------ | ----------- | --------------------------------------- |
| 1   | Engineer            | `engineer`         | `/system`   | `apps/dotood/src/app/(staff)/system/`   |
| 2   | Director            | `director`         | `/director` | `apps/dotood/src/app/(staff)/director/` |
| 3   | Training office     | `admin`, `manager` | `/office`   | `apps/dotood/src/app/(staff)/office/`   |
| 4   | Information officer | `info`             | `/info`     | `apps/dotood/src/app/(staff)/info/`     |
| 5   | Teacher             | `teacher`          | `/teacher`  | `apps/dotood/src/app/(staff)/teacher/`  |
| 6   | Student             | `student`          | portal `/`  | `apps/suragch/`                         |

The information officer does reception and admissions: leads, registering and editing students, the timetable, classes and
courses. No money, pay, enrolment (tuition), attendance or results.

The director only watches: no button or form of theirs changes anything. `/director` says in words what needs attention, then shows the figures;
`/director/teachers` who worked how many hours and whose class is slipping; `/director/classes` every running class (`judgeClass` in
`lib/class-health.ts` compares the last four weeks with the four before). Students, schedule and finance are the shared pages without their
buttons. Their sidebar always shows its names (`[data-director]`, `director:`); the rest of the look is the staff's.

Teachers set and mark all homework (`/teacher/homework`) and see each of their classes in one place (`/teacher/classes/[id]`: students,
homework, daily words, XP, lessons). Teachers keep their own timetable: they open their classes (`/groups/new`) and change a class's name, days and
time ("Анги засах", `update_class`); `private.refuse_double_booking` keeps a teacher in one class at a time.
`/groups` sends them to their own class pages. Their data comes from functions that check the class once (`teacher_classes`,
`class_progress`, `class_lessons`, `homework_board`, ...): reading `attendance` through RLS as a teacher times out without a student filter.
`tasks` are staff to-dos ("Хийх ажил"), not homework.

The training office gives classes to teachers on `/office/classes` and opens them there ("Анги нээх", `open_classes`). It enters only the first
day: a course's `stages` give every end date (`stagePlan` in `@eam/core`). Each stage of a class has its own teacher (`class_stages`);
`groups.teacher_id` is the one of today's stage, moved on every night by `private.hand_over_classes` (pg_cron). `lib/clashes.ts` decides who is
free. A class's `groups.code` is its name. Branches and rooms are not used: the tables are empty and no screen asks for them.
Students change class on `/office/transfers` (`transfer_students`): tuition and payments move with them.

The engineer's console (`/system`) has its own look, after the client's terminal and JARVIS references: a dark instrument panel in cyan with
one monospaced typeface (`[data-console]`: the `console:` variant and the tokens in `globals.css`). `components/hud*.tsx` are its pieces; the
core on the home page reads the state of the system aloud through the browser's own speech, counts only and never names.
`/system/backend` ("Backend") draws the database and says when the Supabase plan has to go up: `lib/supabase-plan.ts` holds the plans' limits, and
pg_cron records a reading every night (`private.record_usage`) for the forecast. Server figures come from `@eam/server/metrics`.

Teachers have a look of their own too, after the client's third reference: a slim rail that opens on hover with every class in its own colour
(`class-tone.ts`), a search bar over the page (`components/teacher-shell.tsx`), one blue and Golos Text (`[data-teacher]`, `teacher:`).
`/teacher?class=` shows one class at a time. `topbar:` styles what the two share. Every other role keeps the green.

The student site must not look like the teachers'. Its layout follows the client's fourth reference: one white sheet on a tinted page, a slim icon rail
(a floating bar on a phone), Onest and cards without lines. Its one colour is the training office's green, as the client asked (no pastels); only
charts use red, yellow, blue and green, a colour per subject (`stageTone`), and every ring has its percentage inside (`Ring`). Its tokens
are in `apps/suragch/src/app/globals.css` (`[data-portal]`), its solid icons in `components/icons.tsx`, the calendar in `components/planner.tsx`. The
signed-out pages keep the logo's blue. Under the pointer the rail opens to its names (`rail-open:`).
The site installs on a phone's home screen like an app, from "Апп татах" (`/me/app`): one press where Chrome offers it, the
browser's own steps elsewhere (`components/install-app.tsx`, `app/manifest.ts`). It works online only.
`/growth` shows the student their progress: each stage of the programme (`portal_stages`), their words (`portal_word_growth`), attendance, homework
and tests. It took the schedule's place in the menu; the calendar on the home page leads to `/schedule`.

```
apps/dotood/src/
  proxy.ts               session refresh, signed-out redirect, "/" and /login to the role's home
  app/
    (public)/            login, auth/google|callback|pending|wrong-app, setup: open without a session
    (staff)/             the ERP shell (rail, mobile menu, @modal dialogs) for every staff role
      page.tsx           "/": sends each role to its home
      system/ director/ office/ info/ teacher/
                         one folder per role home: page.tsx checks the role, dashboard.tsx holds the home's sections
      students/ groups/ schedule/ sessions/ leads/ teachers/ finance/ courses/ tasks/ settings/ account/
                         shared tools: each page and actions.ts checks the roles that may use it
      @modal/            intercepted routes that open the tools as dialogs
    api/                 client-errors, csp-report
  views/                 bodies shared by a page and its dialog (student, session, payment, day, forms); home.tsx: parts every home shares
  components/            UI pieces; charts/ lazy-loads Recharts
  lib/                   auth.ts (requireRole, deny), nav.ts (menu per role), data/ (loaders, React cache()), forms.ts, schemas.ts
```

A page only one role uses goes in that role's folder. A tool several roles share goes under `(staff)/<tool>` with `requireRole(...)`
inside its Suspense boundary; add it to `navFor` in `lib/nav.ts` for the roles that should see it. Role lists (`STAFF`, `MANAGERS`,
`ADMISSIONS`, `TEACHING`) live in `@eam/core` and mirror the SQL helpers (`private.is_staff`, `private.can_admit`, ...).

## Stack

- pnpm 12 workspaces + Turborepo 2, Node 22+. The git remote is `englishacademy976/erp` on GitHub.
- `apps/dotood` (дотоод, "internal"): the staff app for every employee role. Next.js 16.4 App Router, React 19.3, TypeScript strict.
  `next.config.ts` turns on `cacheComponents`, `partialPrefetching` and `reactCompiler`.
- Tailwind CSS 4, configured in CSS (`@theme` in `apps/dotood/src/app/globals.css`). There is no `tailwind.config.*`.
- Supabase Postgres + Auth through `@supabase/ssr`. Schema lives in `supabase/migrations`. Charts: Recharts 3. Validation: zod 4.
- `packages/db` (`@eam/db`): the `Database` type, enum labels in Mongolian, money and date formatters.
- `packages/ui` (`@eam/ui`): shared UI primitives, `cn()` and `theme.css` (the design tokens). `packages/tsconfig`: tsconfig bases.
- `packages/core` (`@eam/core`): isomorphic domain rules shared by the apps: roles (`hasRole`, `assignableRoles`, ...).
- `packages/server` (`@eam/server`): server code shared by the apps: Supabase clients (`/supabase`, `/admin`), the session proxy
  (`/session`), the Google sign-in (`/google`), the current-user layer (`/auth`), error reporting (`/errors`, `/error-routes`), `/rate-limit`, `/audit`,
  and the security headers for `next.config.ts` (`/headers`).
- `apps/suragch` (сурагч, "student"): the student portal (Next.js, same flags, phone first, port 3000). It reads
  only through `portal_*` database functions and shares `@eam/server`, `@eam/ui` and `@eam/db`.
- `apps/elselt` (элсэлт, "admissions"): the public registration page (port 3002), in the logo's blue. Anyone leaves their name, phone and
  course; a server action adds a lead (source `website`, call due today) with the secret key, behind a hidden bot field, five per
  address an hour and one per phone a day. It reads nothing back and links to neither of the other sites.
- Deploys to Vercel: `apps/dotood` is project `eam-erp` (Root Directory `apps/dotood`); `apps/suragch` gets its own project with
  `apps/suragch` as the root directory; `apps/elselt` likewise.
  Both run in `hnd1`.

## Commands (run from the repo root)

- `pnpm dev`, `pnpm build` (run it before calling work done), `pnpm lint`, `pnpm typecheck`, `pnpm format`.
- **Local addresses never change: students http://localhost:3000, ERP http://localhost:3001, admissions http://localhost:3002.**
  The user starts all three with `npm run dev` from the repo root. Use their running sites; never take those ports or leave a server on
  them (for your own tests: the `*-prod` entries in `.claude/launch.json`). One app only: `pnpm suragch`, `pnpm dotood` or `pnpm elselt`.
- One package only: `pnpm --filter dotood <script>` or `pnpm --filter suragch <script>`.
- `npm run demo` opens both sites with an invented academy at http://localhost:4002, where one picks who to be. It runs the migrations in memory
  (`scripts/demo`) and never reaches Supabase. Show and try things there: the live database holds only real data. New features need example
  rows in `scripts/demo/data.mjs`.
- `pnpm supabase:setup` does the whole first-time Supabase setup (secret key, migrations, seed, demo logins, types, Auth config).
- `pnpm db:push` applies new `supabase/migrations`. `pnpm db:types` regenerates `packages/db/src/database.types.ts`. `pnpm db:seed` loads
  demo data. They read `apps/dotood/.env.local` and reach the database through `SUPABASE_ACCESS_TOKEN` (Management API) or `DATABASE_URL`.
- `pnpm db:check` runs every migration, the seed and the RLS checks in PGlite, with no Supabase project. Run it after any SQL change.
- `pnpm db:push` backs up every table to `backups/` (git-ignored) before applying migrations; `pnpm db:backup` does it on demand.
- `pnpm db:grant-engineer <email>` is the only way to create the engineer (technical console) account.
- `pnpm db:demo-logins off` disables the old shared-password demo logins. No site takes their password any more.

## Code style

- Max line length is 160 (Prettier `printWidth: 160`, `.editorconfig`). Run `pnpm format` before committing. Prettier cannot break a
  long string, so `pnpm lint:lines` (also in CI) fails on any longer line: split class lists with `cn()`, use `focusRing` and
  `chipClasses` from `@eam/ui`, and keep a supabase `select()` string one literal (a template literal may span lines; `+` loses the row types).
- UI copy is Mongolian (Cyrillic). Code, identifiers, comments and commit messages are English.
- Money is whole MNT (`numeric(12,0)`), shown with `formatMNT()` from `@eam/db`. Store timestamps as `timestamptz`, show them in
  `Asia/Ulaanbaatar`.

## Rules

- Before using a Next.js API, read its guide in `apps/dotood/node_modules/next/dist/docs/` (see AGENTS.md). Next 16 calls middleware Proxy:
  `apps/dotood/src/proxy.ts` only refreshes the Supabase session and redirects (signed-out users, the other app's accounts, `/` to the
  role's home). Its role comes from the token and is only a hint; pages decide.
- Cache Components: every Supabase read touches cookies, so it must sit behind `<Suspense>`. Never `await` the session at the top of a
  `layout.tsx`; push it into a component inside a boundary.
- Keep `page.tsx` and `layout.tsx` as Server Components. Charts and forms that need state are small `'use client'` components.
- Mutations are Server Actions in an `actions.ts` next to the route: call `requireRole()` first, parse input with zod, then
  `refresh()` or `redirect()`. UI checks only hide things; RLS and `requireRole()` are the real authorization.
- Roles live in `public.profiles.role`: `director`, `admin`, `manager`, `info`, `teacher` (staff ERP), `engineer` (only `/system`),
  `student` (portal). `accountant` and `parent` are retired: the enum keeps them, but the guard refuses to give them to anyone.
  `hasRole` is strict and says who may do something. The director may look wherever an admin works (`maySee`, `requireReader`; in SQL
  `private.has_role` gives them an admin's rows). Never compare `role === "admin"` directly. Never authorize from
  `user_metadata`; `app_metadata.role` is only a routing mirror.
- Never put the Supabase secret key in a `NEXT_PUBLIC_` variable or in client code. It is only for scripts and server code in
  `@eam/server` (`/admin`, `/errors`, `/rate-limit`, `/audit`), always after the caller's role is checked.
- Database changes: add a new file `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql`; never edit a migration that has been applied.
  Load the `supabase-postgres-best-practices` skill first. Then run `pnpm db:push` and `pnpm db:types`.
- Every new table in `public` needs, in the same migration: `grant ... to authenticated, service_role` (Supabase stopped exposing new
  tables to the Data API automatically on 2026-10-30), `enable row level security`, and policies. Use `(select auth.uid())` in
  policies, `security_invoker = true` on views, and keep `security definer` helpers in the `private` schema.

## Security

The system holds children's personal data and the academy's money, so every layer defends itself. Do not weaken any rule below
without the user's explicit agreement.

- **Authorization lives in the database.** Every table in `public` has RLS and policies; anything reachable with a user's JWT through
  the Data API must be safe even if the app is bypassed. Limits, caps and ownership checks go into policies, constraints, triggers or
  the RPC itself, not only into a server action.
- **Roles change only in `public.profiles`, under the acting user's session.** `private.guard_profile` refuses self-changes, keeps
  `director` to directors, `engineer` to the engineer and teachers' access to the engineer (also which teacher record an account opens:
  `private.guard_teacher_login`), and requires `private.engineer_accounts` for the engineer role. The service role only creates inactive
  accounts; then the action grants the role with the user client. Deactivating also bans in Auth.
- **SECURITY DEFINER functions** live in `private` (or are `public` RPCs with an explicit `auth.uid()`/role check inside), set
  `search_path = ''`, return explicit columns, and are granted explicitly: default privileges no longer give `PUBLIC` or `anon`
  execute. `pnpm db:check` fails if a definer function lacks `search_path` or anon can execute anything.
- **Portal users never read business tables.** Students get data only from `portal_*` RPCs that return narrow DTOs for their own
  record, so staff-only columns (notes, teacher rates) cannot leak. The portal shows no money at all.
- **Teachers' pay rates stay with the office.** The information officer and teachers cannot read `teachers`; names and colours reach
  them through `group_overview` (`private.teacher_label`) and `public.teacher_names()`, and `withTeacherNames()` in `lib/data/teachers.ts`
  fills embeds that RLS left empty.
- **Server Actions and Route Handlers are public endpoints.** In each: the role check first, zod with `max()` lengths, ownership
  checks, `underLimit()` from `@eam/server/rate-limit` for anything that can be hammered (sign-in, invites, reports), and
  generic messages to the user (`failed()` in `lib/forms.ts`); raw database or Auth errors never reach the page.
- **Audit:** money, accounts, students, classes and the catalogue are audited by `private.audit_row` triggers; add the trigger to any new
  table with personal data or money. Auth admin calls (create, ban, sign-in links) are logged with `logAuditEvent()`. Only the director
  reads values; the engineer sees metadata only.
- **Errors:** server errors reach `app_errors` through `instrumentation.ts`, browser errors through `/api/client-errors`, CSP reports
  through `/api/csp-report`. `@eam/server/errors` redacts tokens, keys, emails and phone and register numbers and drops query strings.
  Never log cookies, headers, request bodies, passwords or sign-in links.
- **Sessions:** cookies are httpOnly, secure and host-only (no shared parent domain between the two apps). There is no browser
  Supabase client; keep it that way so the CSP can stay at `connect-src 'self'`.
- **Headers** come from `@eam/server/headers` (CSP, HSTS, nosniff, frame denial, referrer and permissions policies). Nonce CSP is
  incompatible with Partial Prerendering, so scripts allow `'unsafe-inline'`; add no third-party script, frame or connect origin.
- **Sign-in links** (students only) are spent on a button press (POST in `/auth/confirm`), never on GET, so link previews cannot consume them.
- **The two sites never meet, and students must not know the ERP exists.** The student site has no link, redirect, address or mention of
  the ERP (copy, metadata, client code, env vars), and the ERP sends nobody to the student site. A staff account on the student site gets the
  same answer as an unregistered Gmail; a student's account on the ERP gets the same answer too. Each app has its own session cookie
  (`SESSION_COOKIE` in `apps/suragch/next.config.ts`). Supabase's Site URL is the student site, because a broken Google sign-in lands there.
- **Google sign-in** is the only sign-in on both sites: no passwords anywhere (`@eam/server/google`). It opens accounts that already exist and
  never creates one: `disable_signup` must stay on in Supabase. The class teacher registers the students of their own class by Gmail
  alone (`/teacher/classes/[id]/access`); the student gives name, age and gender on the first visit (`/welcome`, `students.details_at`). The
  office registers anyone (its one-time link is their backup); only the engineer gives staff access, by entering their Gmail and role in
  `/system/users`. Change anyone's email by replacing the account, never by editing it: the old Google identity would still open it.
- **Children's privacy:** no photo uploads (preset avatars), leaderboards show only opted-in classmates by nickname or first name
  and initial.
- **Dependencies:** pin versions, commit the lockfile, `pnpm audit --prod` runs in CI with Dependabot weekly. Never pass tokens as CLI
  flags or print secrets; scripts read them from `apps/dotood/.env.local`.
- **Preview deployments** use the production database, so they get the publishable key only, never `SUPABASE_SECRET_KEY`.

## UI

- The look follows the client's reference dashboard: a narrow white icon rail (`components/rail.tsx`), a white header bar per page
  (`PageHeader`), white cards on a light grey canvas (`Panel`, `StatCard`, `ActionCard`), Inter, one green accent (`accent`, #10a37f).
  Tokens live in `globals.css` (`@theme`); add a token there rather than a raw hex in a component.
- Anything clicked opens a dialog, not a new page, where it makes sense:
  - A whole page as a dialog: put its body in `src/views/*` (a server component, usually with `variant: "page" | "modal"`), render it
    from the page route, and add `app/(staff)/@modal/(.)<same route>/page.tsx` that wraps it in `RouteModal`. Links then open the dialog;
    a refresh or a shared URL shows the full page.
  - A small form inside a page: `DialogButton`. `ActionForm` closes its dialog and shows a toast when the action returns `ok`.
- Next.js hides a page it leaves and runs its effects again on return. React to a saved form with `useSaved`, not a plain effect, and use
  `DialogLink` for links in menus. Never add a catch-all to `@modal`: it also claims `/login`.
- Custom font sizes (`text-display`, `text-figure`) must be registered in `packages/ui/src/cn.ts` or tailwind-merge drops them.

## Performance

- Vercel functions run in `hnd1` (Tokyo, `apps/dotood/vercel.json`), next to the Supabase project (ap-northeast-1). Keep them together.
- Start independent work together: `withRole(roles, load())` runs the role check and the data load at once but lets the role check
  decide first, so a refused user is sent home rather than shown the error a refusing RPC raises.
- Loaders used by several components on one page are wrapped in React `cache()` (`getCurrentUser`, `getStudent`, `getDashboardStats`…).
- Give each independent section its own `<Suspense>` so fast parts stream first.
- Read the clock (`new Date()`, `ubToday()`) only after request data: `createClient()` calls `connection()`; otherwise call it yourself.
- Heavy client libraries load lazily: charts come from `components/charts/lazy.tsx`, never `recharts` directly in a page.
- Check new SQL with `explain (analyze)` through `scripts/lib/connection.mjs`; avoid correlated subqueries over views in list queries.

## Project skills (`.claude/skills`)

Load the skill that matches the task:

| Task                                               | Skills                                                                |
| -------------------------------------------------- | --------------------------------------------------------------------- |
| Schema, migrations, RLS, SQL, slow queries         | `supabase-postgres-best-practices`, `supabase`                        |
| Supabase Auth, supabase-js, `@supabase/ssr`, CLI   | `supabase`                                                            |
| React and Next.js code, data fetching, bundle size | `vercel-react-best-practices`                                         |
| Cache Components, Suspense boundaries, prefetching | `next-cache-components-adoption`, `next-partial-prefetching-adoption` |
| Checking a change in the running dev server        | `next-dev-loop`                                                       |
| `turbo.json`, workspace packages, task pipelines   | `turborepo`                                                           |
| Visual direction, layout, fonts                    | `frontend-design`, `web-typography`                                   |
| UI and accessibility review                        | `web-design-guidelines`                                               |
| Vercel deploys and env vars with a token           | `vercel-cli-with-tokens`                                              |

The skills are pinned in `skills-lock.json`. To update them, run `npx skills@1.7.0 update -p`, then read every changed `SKILL.md` before
keeping the update.
