"use client";

import { cn } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/nav";
import { isCurrent, NAV_ICONS } from "./nav-icons";

/** The current section is a tab cut out of the page's own canvas: these two corners round it into the sidebar's edge. */
const TAB = cn(
  "bg-paper font-semibold text-accent",
  "before:pointer-events-none before:absolute before:-top-4 before:right-0 before:size-4",
  "before:bg-[radial-gradient(circle_at_0_0,transparent_15.5px,var(--color-paper)_16px)]",
  "after:pointer-events-none after:absolute after:right-0 after:-bottom-4 after:size-4",
  "after:bg-[radial-gradient(circle_at_0_100%,transparent_15.5px,var(--color-paper)_16px)]",
);

export function EngineerSideNav({ items, errors }: { items: NavItem[]; errors: ReactNode }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Үндсэн цэс">
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isCurrent(pathname, item);
          const Icon = NAV_ICONS[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-12 items-center gap-3.5 rounded-l-2xl pr-5 pl-4 text-[15px] transition-colors",
                  "outline-white focus-visible:outline-2 focus-visible:-outline-offset-4",
                  active ? cn(TAB, "outline-accent") : "text-white/85 hover:bg-white/10 hover:text-white",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden strokeWidth={active ? 2.25 : 2} />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.icon === "errors" ? errors : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
