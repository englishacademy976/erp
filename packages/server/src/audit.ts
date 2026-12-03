import "server-only";
import { createAdminClient } from "./admin";
import { reportError, type AppName } from "./errors";

/**
 * Records an action the database cannot see by itself (Auth admin API calls: creating an account, banning it, issuing a
 * sign-in link) in public.audit_log, with the acting user. Table changes are audited by triggers, not by this.
 * Details must never contain passwords, tokens or links.
 */
export async function logAuditEvent(app: AppName, actorId: string, event: string, table: string, rowId: string, details: Record<string, unknown> = {}) {
  const { error } = await createAdminClient().rpc("log_audit_event", {
    p_actor: actorId,
    p_event: event,
    p_table: table,
    p_row_id: rowId,
    p_details: details as never,
  });
  if (error) await reportError({ app, kind: "database", message: `audit event ${event} failed: ${error.message}`, userId: actorId });
}
