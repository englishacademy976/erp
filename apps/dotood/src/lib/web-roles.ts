import type { AppRole } from "@eam/core";

/** Roles this app serves (the proxy imports this, so it must stay free of server-only code). Students use the portal. */
export const WEB_ROLES: readonly AppRole[] = ["engineer", "director", "admin", "manager", "info", "teacher"];
