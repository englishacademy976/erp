import { cn } from "@eam/ui";
import Link from "next/link";

export type SystemTab = "overview" | "errors" | "audit" | "users" | "database";

const TABS: { key: SystemTab; href: string; label: string }[] = [
  { key: "overview", href: "/system", label: "Тойм" },
  { key: "errors", href: "/system/errors", label: "Алдаа" },
  { key: "audit", href: "/system/audit", label: "Аудит" },
  { key: "users", href: "/system/users", label: "Хэрэглэгчид" },
  { key: "database", href: "/system/database", label: "Өгөгдлийн сан" },
];

/** Section switcher of the technical console, shown in each page's header. */
export function SystemTabs({ active }: { active: SystemTab }) {
  return (
    <nav aria-label="Системийн хэсгүүд" className="flex flex-wrap gap-1 rounded-full bg-sunken p-1">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={cn(
            "rounded-full px-3 py-1 text-[13px] text-ink-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent",
            tab.key === active && "bg-surface font-medium text-ink shadow-sm",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
