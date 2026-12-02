import type { AppRole } from "@/lib/auth";

export type NavIcon = "dashboard" | "schedule" | "groups" | "students" | "teachers" | "leads" | "finance" | "courses" | "settings";

export type NavItem = { href: string; label: string; icon: NavIcon; roles?: AppRole[] };

/** Sidebar entries. `roles` hides an entry from everyone else; RLS still guards the data behind it. */
export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Хянах самбар", icon: "dashboard" },
  { href: "/schedule", label: "Хуваарь", icon: "schedule" },
  { href: "/groups", label: "Ангиуд", icon: "groups" },
  { href: "/students", label: "Суралцагчид", icon: "students" },
  { href: "/teachers", label: "Багш нар", icon: "teachers", roles: ["admin", "manager", "accountant"] },
  { href: "/leads", label: "Элсэлт", icon: "leads", roles: ["admin", "manager"] },
  { href: "/finance", label: "Санхүү", icon: "finance", roles: ["admin", "manager", "accountant"] },
  { href: "/courses", label: "Хөтөлбөрүүд", icon: "courses" },
  { href: "/settings", label: "Тохиргоо", icon: "settings", roles: ["admin"] },
];
