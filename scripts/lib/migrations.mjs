import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../..", import.meta.url));
export const MIGRATIONS_DIR = join(ROOT, "supabase", "migrations");
export const SEED_FILE = join(ROOT, "supabase", "seed.sql");
/** Demo homework and hand-ins for the portal; idempotent (it skips itself once any homework exists). */
export const SEED_LEARNING_FILE = join(ROOT, "supabase", "seed_learning.sql");
export const TYPES_FILE = join(ROOT, "packages", "db", "src", "database.types.ts");

/** Migration files in apply order: `<version>_<name>.sql`. */
export async function listMigrations() {
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
  return Promise.all(
    files.map(async (file) => {
      const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
      return { file, version, name: rest.join("_"), sql: await readFile(join(MIGRATIONS_DIR, file), "utf8") };
    }),
  );
}
