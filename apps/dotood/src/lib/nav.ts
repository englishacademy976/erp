import { hasRole, homeFor, type AppRole } from "@eam/core";

export type NavIcon =
  | "dashboard"
  | "schedule"
  | "allocation"
  | "transfers"
  | "groups"
  | "homework"
  | "students"
  | "teachers"
  | "hours"
  | "leads"
  | "finance"
  | "courses"
  | "settings"
  | "access"
  | "errors"
  | "audit"
  | "database"
  | "account";

/**
 * `exact`: marked as the current page only on that very address, not on the pages below it.
 * `also`: marked on the pages below this address too (a list in one place whose details open in another).
 */
export type NavItem = { href: string; label: string; icon: NavIcon; roles?: readonly AppRole[]; exact?: boolean; also?: string };

/**
 * The shared tools behind each role's home. `roles` hides an entry from everyone else; each page checks the role again and RLS
 * guards the data behind it.
 *
 *   director   /director, with its own menu (below): everything to read, nothing to change
 *   admin      /office + every tool, settings
 *   manager    /office + every tool
 *   info       /info + schedule, classes, students, admissions, courses
 *   teacher    /teacher, with its own menu (below): their classes, homework, schedule, students, hours
 *   engineer   /system, with its own menu (below)
 */
const TOOLS: NavItem[] = [
  { href: "/schedule", label: "Хуваарь", icon: "schedule" },
  { href: "/office/classes", label: "Анги хуваарилалт", icon: "allocation", roles: ["admin", "manager"] },
  { href: "/office/transfers", label: "Шилжилт", icon: "transfers", roles: ["admin", "manager"] },
  { href: "/groups", label: "Ангиуд", icon: "groups" },
  { href: "/students", label: "Суралцагчид", icon: "students" },
  { href: "/teachers", label: "Багш нар", icon: "teachers", roles: ["admin", "manager"] },
  { href: "/leads", label: "Элсэлт", icon: "leads", roles: ["admin", "manager", "info"] },
  { href: "/finance", label: "Санхүү", icon: "finance", roles: ["admin", "manager"] },
  { href: "/courses", label: "Хөтөлбөрүүд", icon: "courses" },
  { href: "/settings", label: "Тохиргоо", icon: "settings", roles: ["admin"] },
];

/** The menu for one account: its own home first, then the tools its role may open. */
export function navFor(user: { role: AppRole; teacherId: string | null }): NavItem[] {
  if (user.role === "engineer") {
    return [
      { href: "/system", label: "Хянах самбар", icon: "dashboard", exact: true },
      { href: "/system/users", label: "Нэвтрэх эрх", icon: "access" },
      { href: "/system/errors", label: "Алдаа", icon: "errors" },
      { href: "/system/audit", label: "Өөрчлөлтүүд", icon: "audit" },
      { href: "/system/backend", label: "Backend", icon: "database" },
    ];
  }
  if (user.role === "teacher") {
    return [
      { href: "/teacher", label: "Нүүр", icon: "dashboard", exact: true },
      { href: "/schedule", label: "Хуваарь", icon: "schedule" },
      { href: "/teacher/homework", label: "Даалгавар", icon: "homework" },
      { href: "/teacher/classes", label: "Миний ангиуд", icon: "groups", exact: true },
      { href: "/students", label: "Суралцагчид", icon: "students" },
      ...(user.teacherId ? [{ href: `/teachers/${user.teacherId}`, label: "Миний цаг", icon: "hours" as const }] : []),
    ];
  }
  if (user.role === "director") {
    return [
      { href: "/director", label: "Хянах самбар", icon: "dashboard", exact: true },
      { href: "/director/teachers", label: "Багш нар", icon: "teachers" },
      { href: "/director/classes", label: "Ангиуд", icon: "groups", also: "/groups" },
      { href: "/students", label: "Суралцагчид", icon: "students" },
      { href: "/schedule", label: "Хуваарь", icon: "schedule", also: "/sessions" },
      { href: "/director/admissions", label: "Элсэлт", icon: "leads" },
      { href: "/finance", label: "Санхүү", icon: "finance" },
    ];
  }
  const home: NavItem = { href: homeFor(user.role), label: "Хянах самбар", icon: "dashboard", exact: true };
  return [home, ...TOOLS.filter((item) => !item.roles || hasRole(user.role, item.roles))];
}
