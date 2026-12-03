// Single database tasks. Uses SUPABASE_ACCESS_TOKEN (Management API) or DATABASE_URL from apps/dotood/.env.local.
//
//   node scripts/db.mjs push                    back up every table, then apply supabase/migrations that have not run yet
//   node scripts/db.mjs types                   regenerate packages/db/src/database.types.ts from the live schema
//   node scripts/db.mjs seed                    load supabase/seed.sql into an empty database and create the demo logins
//   node scripts/db.mjs backup                  JSON copy of every public table into backups/<timestamp>/ (git-ignored)
//   node scripts/db.mjs grant-engineer <email>  give the engineer role (technical console) to one account
//   node scripts/db.mjs demo-logins <on|off>    enable or disable the shared-password demo logins
//
// For the whole first-time setup in one go, use `pnpm supabase:setup` (scripts/setup.mjs).
import { openDatabase } from "./lib/connection.mjs";
import { backupTables, createDemoUsers, grantEngineer, loadSeed, pendingMigrations, pushMigrations, setDemoLogins, writeTypes } from "./lib/tasks.mjs";

const COMMANDS = ["push", "types", "seed", "backup", "grant-engineer", "demo-logins"];
const [command, arg] = process.argv.slice(2);
if (!COMMANDS.includes(command)) {
  console.error(`Usage: node scripts/db.mjs <${COMMANDS.join("|")}> [argument]`);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const needSecret = () => {
  if (!secretKey || !url) throw new Error("NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY must be set (pnpm supabase:setup fetches them).");
};

let db;
try {
  db = await openDatabase();
  console.log(`Using ${db.kind}.`);
  if (command === "push") {
    const pending = await pendingMigrations(db);
    if (pending.length) {
      const { dir, tables } = await backupTables(db);
      console.log(`Backed up ${tables} tables to ${dir}`);
    }
    const count = await pushMigrations(db);
    console.log(count ? `${count} migration(s) applied.` : "Database is up to date.");
  }
  if (command === "types") console.log(`Wrote ${await writeTypes(db)}`);
  if (command === "backup") {
    const { dir, tables } = await backupTables(db);
    console.log(`Backed up ${tables} tables to ${dir}`);
  }
  if (command === "seed") {
    console.log((await loadSeed(db)) ? "Loaded seed.sql." : "Demo data already present, skipped seed.sql.");
    if (secretKey) {
      for (const line of await createDemoUsers(db, { url, secretKey })) console.log(`  ${line}`);
    } else {
      console.log("SUPABASE_SECRET_KEY is not set, so no demo logins were created. `pnpm supabase:setup` fetches it for you.");
    }
  }
  if (command === "grant-engineer") {
    if (!arg?.includes("@")) throw new Error("Usage: node scripts/db.mjs grant-engineer <email>");
    needSecret();
    console.log(await grantEngineer(db, { url, secretKey, email: arg }));
  }
  if (command === "demo-logins") {
    if (arg !== "on" && arg !== "off") throw new Error("Usage: node scripts/db.mjs demo-logins <on|off>");
    needSecret();
    for (const line of await setDemoLogins({ url, secretKey, enabled: arg === "on" })) console.log(`  ${line}`);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db?.close();
}
