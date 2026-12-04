// First-time setup of the Supabase project, end to end, from one personal access token:
//
//   1. checks the project is reachable and running
//   2. fetches the secret (and publishable) API key into apps/dotood/.env.local
//   3. applies all migrations
//   4. loads the demo data and creates the admin account (ERP_ADMIN_EMAIL)
//   5. regenerates the TypeScript types from the live schema
//   6. turns off public sign-ups (the engineer gives staff access in /system/users)
//
// Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_ACCESS_TOKEN in apps/dotood/.env.local.
// Safe to run again: applied migrations, existing data and existing users are skipped.
import { managementApi, openDatabase, projectRef } from "./lib/connection.mjs";
import { setEnv } from "./lib/env.mjs";
import { createAdminAccount, loadSeed, pickKeys, pushMigrations, writeTypes } from "./lib/tasks.mjs";

const step = (n, text) => console.log(`\n${n}. ${text}`);
let db;

try {
  const ref = projectRef();
  if (!ref) throw new Error("NEXT_PUBLIC_SUPABASE_URL is missing or is not a https://<ref>.supabase.co URL.");
  const api = managementApi();
  if (!api) throw new Error("SUPABASE_ACCESS_TOKEN is missing. Create one at https://supabase.com/dashboard/account/tokens.");

  step(1, "Project");
  const project = await api.project();
  console.log(`  ${project.name ?? ref} (${project.region ?? "?"}), status ${project.status ?? "unknown"}`);
  if (project.status && !String(project.status).startsWith("ACTIVE")) {
    throw new Error(`The project is ${project.status}. Restore or unpause it in the Supabase dashboard, then run this again.`);
  }

  step(2, "API keys");
  const keys = pickKeys(await api.apiKeys());
  if (!process.env.SUPABASE_SECRET_KEY && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    if (!keys.secret) throw new Error("No secret API key found. Create one under Project Settings → API Keys, then run this again.");
    await setEnv("SUPABASE_SECRET_KEY", keys.secret, "Server-only Supabase secret key (fetched by scripts/setup.mjs)");
    console.log("  saved SUPABASE_SECRET_KEY to apps/dotood/.env.local");
  } else {
    console.log("  SUPABASE_SECRET_KEY already set");
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY && !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY && keys.publishable) {
    await setEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", keys.publishable);
    console.log("  saved NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }

  db = await openDatabase();
  step(3, `Migrations (${db.kind})`);
  const applied = await pushMigrations(db);
  console.log(applied ? `  ${applied} migration(s) applied` : "  already up to date");

  step(4, "Demo data and the admin account");
  const started = Date.now();
  console.log((await loadSeed(db)) ? `  loaded seed.sql in ${((Date.now() - started) / 1000).toFixed(1)}s` : "  demo data already present");
  const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (process.env.ERP_ADMIN_EMAIL) {
    console.log(`  ${await createAdminAccount({ url: process.env.NEXT_PUBLIC_SUPABASE_URL, secretKey, email: process.env.ERP_ADMIN_EMAIL })}`);
  }

  step(5, "TypeScript types");
  console.log(`  wrote ${await writeTypes(db)}`);

  step(6, "Auth settings");
  // Supabase sends a Google sign-in that breaks to the site URL: the student site, never the ERP.
  const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL;
  // Where Google sign-in may return, on both sites; the ending lets it carry ?next=. Addresses already allowed stay.
  const sites = ["http://localhost:3000", "http://localhost:3001", portalUrl, process.env.ERP_URL].filter(Boolean);
  const { uri_allow_list: allowed } = await api.call("GET", "/config/auth");
  const returnUrls = new Set([...(allowed ? allowed.split(",") : []), ...sites.map((site) => `${site}/auth/callback**`)]);
  await api.updateAuthConfig({ disable_signup: true, uri_allow_list: [...returnUrls].join(","), ...(portalUrl ? { site_url: portalUrl } : {}) });
  console.log(`  public sign-ups turned off${portalUrl ? `, site URL set to ${portalUrl}` : ""}`);

  console.log("\nDone. Run `pnpm db:grant-engineer <your Gmail>`, sign in with Google at http://localhost:3001 and give others access there.");
} catch (error) {
  console.error(`\n${error.message}`);
  process.exitCode = 1;
} finally {
  await db?.close();
}
