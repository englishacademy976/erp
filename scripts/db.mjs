// Single database tasks. Uses SUPABASE_ACCESS_TOKEN (Management API) or DATABASE_URL from apps/web/.env.local.
//
//   node scripts/db.mjs push    apply supabase/migrations that have not run yet
//   node scripts/db.mjs types   regenerate packages/db/src/database.types.ts from the live schema
//   node scripts/db.mjs seed    load supabase/seed.sql into an empty database and create the demo logins
//
// For the whole first-time setup in one go, use `pnpm supabase:setup` (scripts/setup.mjs).
import { openDatabase } from "./lib/connection.mjs";
import { createDemoUsers, loadSeed, pushMigrations, writeTypes } from "./lib/tasks.mjs";

const command = process.argv[2];
if (!["push", "types", "seed"].includes(command)) {
  console.error("Usage: node scripts/db.mjs <push|types|seed>");
  process.exit(1);
}

let db;
try {
  db = await openDatabase();
  console.log(`Using ${db.kind}.`);
  if (command === "push") {
    const count = await pushMigrations(db);
    console.log(count ? `${count} migration(s) applied.` : "Database is up to date.");
  }
  if (command === "types") console.log(`Wrote ${await writeTypes(db)}`);
  if (command === "seed") {
    console.log((await loadSeed(db)) ? "Loaded seed.sql." : "Demo data already present, skipped seed.sql.");
    const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (secretKey) {
      for (const line of await createDemoUsers(db, { url: process.env.NEXT_PUBLIC_SUPABASE_URL, secretKey })) console.log(`  ${line}`);
    } else {
      console.log("SUPABASE_SECRET_KEY is not set, so no demo logins were created. `pnpm supabase:setup` fetches it for you.");
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db?.close();
}
