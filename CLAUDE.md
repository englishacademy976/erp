@apps/web/AGENTS.md

# EAM ERP

ERP for The English Academy of Mongolia (Монголын Англи Хэлний Академи): an English academy in Ulaanbaatar that teaches IELTS, TOEFL iBT,
SAT and GRE/GMAT prep, general English by CEFR level, kids' English and a speaking club, across several branches. Staff use the ERP to run
admissions, classes, teacher schedules and paid hours, tuition, attendance, exam results and reports.

## Stack

- pnpm 12 workspaces + Turborepo 2, Node 22+. The git remote is `englishacademy976/erp` on GitHub.
- `apps/web`: Next.js 16.4 App Router, React 19.3, TypeScript strict. `next.config.ts` turns on `cacheComponents`, `partialPrefetching`
  and `reactCompiler`.
- Tailwind CSS 4, configured in CSS (`@theme` in `apps/web/src/app/globals.css`). There is no `tailwind.config.*`.
- Supabase Postgres + Auth through `@supabase/ssr`. Schema lives in `supabase/migrations`. Charts: Recharts 3. Validation: zod 4.
- `packages/db` (`@eam/db`): the `Database` type, enum labels in Mongolian, money and date formatters.
- `packages/ui` (`@eam/ui`): shared UI primitives and `cn()`. `packages/tsconfig`: shared tsconfig bases.
- Deploys to Vercel with `apps/web` as the project root directory.

## Commands (run from the repo root)

- `pnpm dev`, `pnpm build` (run it before calling work done), `pnpm lint`, `pnpm typecheck`, `pnpm format`.
- One package only: `pnpm --filter web <script>`.
- `pnpm supabase:setup` does the whole first-time Supabase setup (secret key, migrations, seed, demo logins, types, Auth config).
- `pnpm db:push` applies new `supabase/migrations`. `pnpm db:types` regenerates `packages/db/src/database.types.ts`. `pnpm db:seed` loads
  demo data. They read `apps/web/.env.local` and reach the database through `SUPABASE_ACCESS_TOKEN` (Management API) or `DATABASE_URL`.
- `pnpm db:check` runs every migration, the seed and the RLS checks in PGlite, with no Supabase project. Run it after any SQL change.

## Code style

- Max line length is 160 (Prettier `printWidth: 160`, `.editorconfig`). Run `pnpm format` before committing.
- UI copy is Mongolian (Cyrillic). Code, identifiers, comments and commit messages are English.
- Money is whole MNT (`numeric(12,0)`), shown with `formatMNT()` from `@eam/db`. Store timestamps as `timestamptz`, show them in
  `Asia/Ulaanbaatar`.

## Rules

- Before using a Next.js API, read its guide in `apps/web/node_modules/next/dist/docs/` (see AGENTS.md). Next 16 calls middleware Proxy:
  `apps/web/src/proxy.ts` only refreshes the Supabase session and redirects signed-out users.
- Cache Components: every Supabase read touches cookies, so it must sit behind `<Suspense>`. Never `await` the session at the top of a
  `layout.tsx`; push it into a component inside a boundary.
- Keep `page.tsx` and `layout.tsx` as Server Components. Charts and forms that need state are small `'use client'` components.
- Mutations are Server Actions in an `actions.ts` next to the route: parse input with zod, call `requireRole()` first, then `refresh()`
  or `redirect()`. UI checks only hide things; RLS and `requireRole()` are the real authorization.
- Roles are `admin`, `manager`, `accountant`, `teacher`, stored in `public.profiles.role`. Never authorize from `user_metadata`.
- Never put the Supabase secret key in a `NEXT_PUBLIC_` variable or in client code. It is only for scripts and admin-only server code.
- Database changes: add a new file `supabase/migrations/<YYYYMMDDHHMMSS>_<name>.sql`; never edit a migration that has been applied.
  Load the `supabase-postgres-best-practices` skill first. Then run `pnpm db:push` and `pnpm db:types`.
- Every new table in `public` needs, in the same migration: `grant ... to authenticated, service_role` (Supabase stopped exposing new
  tables to the Data API automatically on 2026-10-30), `enable row level security`, and policies. Use `(select auth.uid())` in
  policies, `security_invoker = true` on views, and keep `security definer` helpers in the `private` schema.

## UI

- The look follows the client's reference dashboard: a narrow white icon rail (`components/rail.tsx`), a white header bar per page
  (`PageHeader`), white cards on a light grey canvas (`Panel`, `StatCard`, `ActionCard`), Inter, one green accent (`accent`, #10a37f).
  Tokens live in `globals.css` (`@theme`); add a token there rather than a raw hex in a component.
- Anything clicked opens a dialog, not a new page, where it makes sense:
  - A whole page as a dialog: put its body in `src/views/*` (a server component, usually with `variant: "page" | "modal"`), render it
    from the page route, and add `app/(app)/@modal/(.)<same route>/page.tsx` that wraps it in `RouteModal`. Links then open the dialog;
    a refresh or a shared URL shows the full page.
  - A small form inside a page: `DialogButton`. `ActionForm` closes its dialog and shows a toast when the action returns `ok`.
- Custom font sizes (`text-display`, `text-figure`) must be registered in `packages/ui/src/cn.ts` or tailwind-merge drops them.

## Performance

- Vercel functions run in `hnd1` (Tokyo, `apps/web/vercel.json`), next to the Supabase project (ap-northeast-1). Keep them together.
- Start independent work together: `Promise.all` the auth check with the data load (RLS already guards the rows).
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
