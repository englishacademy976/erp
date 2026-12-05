import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "./admin";

/** The buckets public.rate_limit_hit accepts (see supabase/migrations/20261203000100_harden_roles.sql). */
export type RateBucket = "sign_in" | "client_error" | "invite" | "registration" | "phone";

/** The client's IP address as Vercel's edge reports it (it overwrites these headers, so clients cannot spoof them). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

/**
 * Counts one hit for `key` in `bucket` and says whether it is still within `max` hits per `windowSeconds`.
 * The key is hashed before it reaches the database. Fails open: if the database cannot answer, the request goes through
 * (Supabase Auth keeps its own limits), because locking everyone out during an outage is worse.
 */
export async function underLimit(bucket: RateBucket, key: string, max: number, windowSeconds: number): Promise<boolean> {
  const subject = createHash("sha256").update(`${bucket}|${key}`).digest("hex").slice(0, 40);
  try {
    const { data, error } = await createAdminClient().rpc("rate_limit_hit", {
      p_bucket: bucket,
      p_subject: subject,
      p_max: max,
      p_window_seconds: windowSeconds,
    });
    return error ? true : data !== false;
  } catch {
    return true;
  }
}
