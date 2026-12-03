// The web app's data access layer for the session. The shared implementation lives in @eam/server/auth.
export { getCurrentUser, requireRole, requireUser, type CurrentUser } from "@eam/server/auth";
export { isManager, isStaff, MANAGERS, STAFF, type AppRole } from "@eam/core";
