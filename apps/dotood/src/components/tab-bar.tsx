"use client";

import { cn, focusRingInset } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/nav";
import { isCurrent, NAV_ICONS } from "./nav-icons";

export function Count({ value, label }: { value: number; label: string }) {
  if (!value) return null;
  return (
    <span className="tabular grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-white">
      <span className="sr-only">{label}: </span>
      {value}
    </span>
  );
}

/** The menu on phones for the roles with a sidebar: four sections along the bottom. `counts` marks an entry, by its address. */
export function TabBar({ items, counts = {} }: { items: NavItem[]; counts?: Record<string, { value: number; label: string }> }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Үндсэн цэс" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const active = isCurrent(pathname, item);
          const Icon = NAV_ICONS[item.icon];
          const count = counts[item.href];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 px-1 pt-2.5 pb-2 text-[11px] font-medium",
                  focusRingInset,
                  active ? "text-accent-strong" : "text-ink-muted",
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full", active && "bg-accent-soft")}>
                  <Icon className="size-[22px]" aria-hidden strokeWidth={active ? 2.25 : 2} />
                </span>
                <span className="max-w-full truncate">{item.label}</span>
                {count?.value ? (
                  <span className="absolute top-1 left-1/2 ml-2">
                    <Count {...count} />
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
