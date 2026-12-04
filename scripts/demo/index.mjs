// `npm run demo`: both sites with an invented academy, to look at and try everything in. It needs no Supabase and no Google account and
// never touches the real data: the database lives in memory and starts afresh each time.
//
//   http://localhost:4002   choose who to be (the sites themselves are on 4000 and 4001, beside those of `npm run dev`)
import { spawn } from "node:child_process";
import { rm } from "node:fs/promises";
import { createServer } from "node:http";
import { join } from "node:path";
import { openLocalDatabase } from "../lib/local-database.mjs";
import { ROOT } from "../lib/migrations.mjs";
import { pushMigrations } from "../lib/tasks.mjs";
import { createAuth, tokenUser } from "./auth.mjs";
import { seedDemo } from "./data.mjs";
import { waitPage } from "./people-page.mjs";
import { createRest } from "./rest.mjs";

const PORTS = { suragch: 4000, dotood: 4001 };
const FRONT = "http://localhost:4002";
const sites = Object.fromEntries(Object.entries(PORTS).map(([app, port]) => [app, `http://localhost:${port}`]));
const SECRET = "sb_secret_demo";
const env = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: FRONT,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_demo",
  NEXT_PUBLIC_PORTAL_URL: sites.suragch,
  SUPABASE_SECRET_KEY: SECRET,
  // The browser shares cookies between ports, so the demo's must not sign anyone out of the site `npm run dev` serves.
  SESSION_COOKIE: "eam-demo-suragch",
  // One real student may be shown sample progress (apps/suragch/src/lib/sample.ts); here everyone has their own.
  SAMPLE_STUDENT: "",
  NEXT_TELEMETRY_DISABLED: "1",
};

/** Runs a command; the promise settles when it ends. Everything started here stops with the demo. */
const children = [];
function run(command, args, options) {
  const child = spawn(command, args, { cwd: ROOT, env, stdio: ["ignore", "inherit", "inherit"], ...options });
  children.push(child);
  return new Promise((resolve, reject) => child.on("exit", (code) => (code ? reject(new Error(`${command} stopped with ${code}`)) : resolve())));
}
const stop = (code = 0) => {
  for (const child of children) child.kill();
  process.exit(code);
};
process.on("SIGINT", () => stop()).on("SIGTERM", () => stop());

/** What the engineer's page reads about the server. */
const metrics = () =>
  [
    ["node_memory_MemTotal_bytes{}", 1_000_000_000],
    ["node_memory_MemAvailable_bytes{}", 430_000_000],
    ['node_filesystem_size_bytes{mountpoint="/data"}', 8_000_000_000],
    ['node_filesystem_avail_bytes{mountpoint="/data"}', 6_900_000_000],
    ['node_cpu_online{cpu="0"}', 1],
    ['node_cpu_online{cpu="1"}', 1],
    ["node_load5{}", 0.22],
    ["node_boot_time_seconds{}", Math.floor(Date.now() / 1000) - 12 * 86_400],
  ]
    .map(([name, value]) => `${name} ${value}`)
    .join("\n");

let api;
createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const url = new URL(request.url, FRONT);
  const result = api
    ? await api(request, url, Buffer.concat(chunks).toString()).catch((error) => {
        console.error(`[demo] ${request.method} ${url.pathname}:`, error);
        return { status: 500, body: JSON.stringify({ message: error.message }) };
      })
    : { status: 200, html: waitPage };
  const type = result.html ? "text/html; charset=utf-8" : "application/json; charset=utf-8";
  response.writeHead(result.status, { "content-type": type, ...result.headers }).end(request.method === "HEAD" ? undefined : (result.html ?? result.body));
}).listen(Number(new URL(FRONT).port), "localhost");

try {
  console.log("Жишээ өгөгдлийг бэлдэж байна...");
  const db = await openLocalDatabase();
  const { log } = console;
  console.log = () => {};
  await pushMigrations(db);
  console.log = log;
  // As in Supabase: times in UTC, and the cache of the Free plan's server (the engineer's page reads the plan from it).
  await db.script("set timezone = 'UTC'; set effective_cache_size = '384MB';");
  await seedDemo(db);
  const rest = await createRest(db.db);
  const auth = createAuth(db, sites);

  // Turborepo keeps the last build, so this takes about a minute the first time and a few seconds afterwards.
  console.log("Хоёр сайтыг бэлдэж байна. Анх удаа нэг минут орчим болно.");
  // A dev server leaves the types of pages that may be gone by now, and the build would stumble over them. It writes them again.
  for (const app of Object.keys(PORTS)) await rm(join(ROOT, "apps", app, ".next/dev/types"), { recursive: true, force: true });
  await run("pnpm turbo run build --output-logs=errors-only", [], { shell: true });
  for (const [app, port] of Object.entries(PORTS)) {
    const cwd = join(ROOT, "apps", app);
    const next = [join(cwd, "node_modules/next/dist/bin/next"), "start", "--port", String(port), "--hostname", "localhost"];
    run(process.execPath, next, { cwd, env: { ...env, SESSION_COOKIE: `eam-demo-${app}` }, stdio: ["ignore", "ignore", "inherit"] }).catch((error) => {
      console.error(`${sites[app]}: ${error.message}`);
      stop(1);
    });
  }
  for (const site of Object.values(sites)) {
    while (!(await fetch(`${site}/login`).catch(() => null))) await new Promise((resolve) => setTimeout(resolve, 300));
  }

  api = async (request, url, body) => {
    if (url.pathname.endsWith("/metrics")) return { status: 200, body: metrics() };
    if (!url.pathname.startsWith("/rest/v1/")) return auth(request, url, body);
    if (request.headers.apikey === SECRET) return rest(request, url, body, { role: "service_role", userId: null });
    const userId = tokenUser(request);
    return rest(request, url, body, { role: userId ? "authenticated" : "anon", userId });
  };
  console.log(`\nБэлэн боллоо. Хөтчөөр нээгээрэй:  ${FRONT}\nЗогсоох бол Ctrl+C дарна.\n`);
} catch (error) {
  console.error(error);
  stop(1);
}
