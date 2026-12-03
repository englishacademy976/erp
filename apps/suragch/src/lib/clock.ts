import "server-only";
import { connection } from "next/server";

/**
 * The current time for a server component, read after the request has started (Cache Components treats the clock as
 * request data). A server component renders once per request, so the value is stable within that render.
 */
export async function requestNow() {
  await connection();
  return Date.now();
}
