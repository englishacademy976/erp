import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { ROOT } from "./migrations.mjs";

export const ENV_FILE = join(ROOT, "apps", "dotood", ".env.local");

/** Sets NAME=value in apps/dotood/.env.local (replacing an existing line) and in process.env. Never logs the value. */
export async function setEnv(name, value, comment) {
  let text = "";
  try {
    text = await readFile(ENV_FILE, "utf8");
  } catch {
    // the file does not exist yet
  }
  const line = `${name}=${value}`;
  const pattern = new RegExp(`^${name}=.*$`, "m");
  if (pattern.test(text)) {
    text = text.replace(pattern, line);
  } else {
    text = `${text}${text && !text.endsWith("\n") ? "\n" : ""}${comment ? `# ${comment}\n` : ""}${line}\n`;
  }
  await writeFile(ENV_FILE, text);
  process.env[name] = value;
}
