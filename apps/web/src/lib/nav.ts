import { hasRole, homeFor, type AppRole } from "@eam/core";

export type NavIcon = "dashboard" | "office" | "schedule" | "groups" | "students" | "teachers" | "leads" | "finance" | "courses" | "settings";

export type NavItem = { href: string; label: string; icon: NavIcon; roles?: readonly AppRole[] };

/**
 * The shared tools behind each role's home. `roles` hides an entry from everyone else (a director passes wherever an
 * admin does); each page checks the role again and RLS guards the data behind it.
 *
 *   director   /director + the office's home and every tool
 *   admin      /office + every tool, settings
 *   manager    /office + every tool
 *   info       /info + schedule, classes, students, admissions, courses
 *   teacher    /teacher + schedule, own classes and students, own hours, courses
 *   engineer   /system only
 */
const TOOLS: NavItem[] = [
  { href: "/office", label: "Сургалтын алба", icon: "office", roles: ["director"] },
  { href: "/schedule", label: "Хуваарь", icon: "schedule" },
  { href: "/groups", label: "Ангиуд", icon: "groups" },
  { href: "/students", label: "Суралцагчид", icon: "students" },
  { href: "/teachers", label: "Багш нар", icon: "teachers", roles: ["admin", "manager"] },
  { href: "/leads", label: "Элсэлт", icon: "leads", roles: ["admin", "manager", "info"] },
  { href: "/finance", label: "Санхүү", icon: "finance", roles: ["admin", "manager"] },
  { href: "/courses", label: "Хөтөлбөрүүд", icon: "courses" },
  { href: "/settings", label: "Тохиргоо", icon: "settings", roles: ["admin"] },
];

/** The rail and mobile menu for one account: its own home first, then the tools its role may open. */
export function navFor(user: { role: AppRole; teacherId: string | null }): NavItem[] {
  if (user.role === "engineer") return [{ href: "/system", label: "Систем", icon: "dashboard" }];
  const home: NavItem = { href: homeFor(user.role), label: user.role === "director" ? "Захирлын самбар" : "Хянах самбар", icon: "dashboard" };
  const items = [home, ...TOOLS.filter((item) => !item.roles || hasRole(user.role, item.roles))];
  if (user.role === "teacher" && user.teacherId) {
    items.splice(items.findIndex((i) => i.href === "/students") + 1, 0, { href: `/teachers/${user.teacherId}`, label: "Миний цаг", icon: "teachers" });
  }
  return items;
}
