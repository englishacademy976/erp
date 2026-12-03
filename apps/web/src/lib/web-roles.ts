import type { AppRole } from "@eam/core";

/** Roles this app serves (the proxy imports this, so it must stay free of server-only code). The engineer only reaches /system. */
export const WEB_ROLES: readonly AppRole[] = ["director", "admin", "manager", "accountant", "teacher", "engineer"];
