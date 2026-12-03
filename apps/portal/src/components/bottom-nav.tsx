"use client";

import { cn } from "@eam/ui";
import { CalendarDays, Home, Trophy, User, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const TABS = [
  { href: "/", label: "Нүүр", icon: Home },
  { href: "/schedule", label: "Хуваарь", icon: CalendarDays },
  { href: "/achievements", label: "Амжилт", icon: Trophy },
  { href: "/payments", label: "Төлбөр", icon: Wallet },
  { href: "/me", label: "Би", icon: User },
];

/** The phone tab bar. A parent's chosen child (?child=) follows them from tab to tab. */
export function BottomNav() {
  const pathname = usePathname();
  const child = useSearchParams().get("child");
  return (
    <nav
      aria-label="Үндсэн цэс"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:static md:mx-auto md:mt-8 md:max-w-xl md:rounded-2xl md:border"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={child ? `${href}?child=${child}` : href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
                  active ? "text-accent" : "text-ink-muted hover:text-ink",
                )}
              >
                <Icon className="size-6" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
