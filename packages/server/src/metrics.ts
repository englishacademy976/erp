import "server-only";
import { supabaseUrl } from "./env";

// How hard the project's own server is working, from Supabase's metrics endpoint. It takes the secret key, so call it only after the
// caller's role is checked (the engineer), as with ./admin.

export type ServerMetrics = {
  memory: { used: number; total: number };
  disk: { used: number; total: number };
  /** The five-minute load as a share of the processor. */
  load: number;
  startedAt: number;
};

/** The first value of each metric asked for, from Prometheus' text format. `label` picks one of several, e.g. a disk. */
function reader(text: string) {
  const lines = text.split("\n");
  return (name: string, label = "") => {
    const line = lines.find((l) => l.startsWith(`${name}{`) && l.includes(label));
    return line ? Number(line.slice(line.lastIndexOf(" ") + 1)) : Number.NaN;
  };
}

/** Null when Supabase does not answer in time or leaves a figure out: the page stands without them. */
export async function getServerMetrics(): Promise<ServerMetrics | null> {
  const secret = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return null;
  try {
    const response = await fetch(`${supabaseUrl}/customer/v1/privileged/metrics`, {
      headers: { authorization: `Basic ${Buffer.from(`service_role:${secret}`).toString("base64")}` },
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return null;
    const text = await response.text();
    const read = reader(text);
    const processors = text.split("\n").filter((l) => l.startsWith("node_cpu_online{")).length || 1;
    const metrics = {
      memory: { total: read("node_memory_MemTotal_bytes"), used: read("node_memory_MemTotal_bytes") - read("node_memory_MemAvailable_bytes") },
      disk: {
        total: read("node_filesystem_size_bytes", 'mountpoint="/data"'),
        used: read("node_filesystem_size_bytes", 'mountpoint="/data"') - read("node_filesystem_avail_bytes", 'mountpoint="/data"'),
      },
      load: read("node_load5") / processors,
      startedAt: read("node_boot_time_seconds") * 1000,
    };
    return [metrics.memory.used, metrics.disk.used, metrics.load, metrics.startedAt].every(Number.isFinite) ? metrics : null;
  } catch {
    return null;
  }
}
