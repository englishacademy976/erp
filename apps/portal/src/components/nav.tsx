"use client";

import { cn, focusRingInset } from "@eam/ui";
import { BookA, CalendarDays, ClipboardList, FileText, House, Settings, TrendingUp, Trophy, UserRound, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string; icon: LucideIcon; also?: string[] };

/** The desktop sidebar: every section of the portal. */
const SIDE: NavItem[] = [
  { href: "/", label: "Нүүр", icon: House },
  { href: "/words", label: "Өдрийн 50 үг", icon: BookA },
  { href: "/homework", label: "Даалгавар", icon: ClipboardList },
  { href: "/schedule", label: "Хуваарь ба ирц", icon: CalendarDays },
  { href: "/progress", label: "Миний ахиц", icon: TrendingUp },
  { href: "/achievements", label: "Амжилт", icon: Trophy },
  { href: "/requests", label: "Хүсэлт", icon: FileText },
];

/** The phone tab bar: the four daily sections and the profile, which leads to everything else. */
const TABS: NavItem[] = [
  { href: "/", label: "Нүүр", icon: House },
  { href: "/words", label: "Үгс", icon: BookA },
  { href: "/homework", label: "Даалгавар", icon: ClipboardList },
  { href: "/schedule", label: "Хуваарь", icon: CalendarDays },
  { href: "/me", label: "Би", icon: UserRound, also: ["/progress", "/achievements", "/requests"] },
];

function isActive(item: NavItem, pathname: string | null) {
  if (!pathname) return false;
  const matches = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return matches(item.href) || (item.also ?? []).some(matches);
}

/** Counts shown next to a section, e.g. homework still to do. */
export type NavBadges = Partial<Record<string, number>>;

// Each nav comes in two parts: the view takes the path as a prop (a fallback passes null: nothing marked active), and
// the wrapper reads it with usePathname(), which on a dynamic route is request data and must sit inside <Suspense>.

export function SideNav({ badges }: { badges?: NavBadges }) {
  return <SideNavView pathname={usePathname()} badges={badges} />;
}

export function SideNavView({ pathname, badges = {} }: { pathname: string | null; badges?: NavBadges }) {
  return (
    <nav aria-label="Үндсэн цэс" className="flex flex-col gap-1">
      {SIDE.map((item) => (
        <SideLink key={item.href} item={item} active={isActive(item, pathname)} badge={badges[item.href]} />
      ))}
    </nav>
  );
}

const SETTINGS: NavItem = { href: "/me", label: "Профайл ба тохиргоо", icon: Settings };

export function SettingsLink() {
  return <SettingsLinkView pathname={usePathname()} />;
}

export function SettingsLinkView({ pathname }: { pathname: string | null }) {
  return <SideLink item={SETTINGS} active={isActive(SETTINGS, pathname)} />;
}

function SideLink({ item, active, badge }: { item: NavItem; active: boolean; badge?: number }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors",
        focusRingInset,
        active ? "bg-accent-soft font-semibold text-accent-strong" : "text-ink-muted hover:bg-sunken hover:text-ink",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden strokeWidth={active ? 2.25 : 2} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {badge ? (
        <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-white">
          <span className="sr-only">, хийх </span>
          {badge}
        </span>
      ) : null}
    </Link>
  );
}

export function BottomNav({ badges }: { badges?: NavBadges }) {
  return <BottomNavView pathname={usePathname()} badges={badges} />;
}

export function BottomNavView({ pathname, badges = {} }: { pathname: string | null; badges?: NavBadges }) {
  return (
    <nav
      aria-label="Үндсэн цэс"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {TABS.map((item) => {
          const active = isActive(item, pathname);
          const Icon = item.icon;
          const badge = badges[item.href];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium",
                  focusRingInset,
                  active ? "text-accent-strong" : "text-ink-muted hover:text-ink",
                )}
              >
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-accent-soft")}>
                  <Icon className="size-[22px]" aria-hidden strokeWidth={active ? 2.25 : 2} />
                </span>
                {item.label}
                {badge ? (
                  <span
                    className={cn(
                      "tabular absolute top-1.5 left-1/2 ml-2.5 grid h-4 min-w-4 place-items-center",
                      "rounded-full bg-accent px-1 text-[10px] font-semibold text-white",
                    )}
                  >
                    <span className="sr-only">, хийх </span>
                    {badge}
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
