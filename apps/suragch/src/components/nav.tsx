"use client";

import { cn, focusRing, focusRingInset } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarIcon, HomeIcon, HomeworkIcon, MedalIcon, PersonIcon, ProgressIcon, RequestIcon, WordsIcon, type Icon } from "./icons";

type NavItem = { href: string; label: string; icon: Icon; also?: string[] };

/** The computer's rail: every section of the portal. The student's own page is the avatar under it. */
const RAIL: NavItem[] = [
  { href: "/", label: "Нүүр", icon: HomeIcon },
  { href: "/words", label: "Өдрийн үг", icon: WordsIcon },
  { href: "/homework", label: "Даалгавар", icon: HomeworkIcon },
  { href: "/schedule", label: "Хуваарь ба ирц", icon: CalendarIcon },
  { href: "/progress", label: "Миний ахиц", icon: ProgressIcon },
  { href: "/achievements", label: "Амжилт", icon: MedalIcon },
  { href: "/requests", label: "Хүсэлт", icon: RequestIcon },
];

/** The phone tab bar: the four daily sections and the profile, which leads to everything else. */
const TABS: NavItem[] = [
  { href: "/", label: "Нүүр", icon: HomeIcon },
  { href: "/words", label: "Үгс", icon: WordsIcon },
  { href: "/homework", label: "Даалгавар", icon: HomeworkIcon },
  { href: "/schedule", label: "Хуваарь", icon: CalendarIcon },
  { href: "/me", label: "Би", icon: PersonIcon, also: ["/progress", "/achievements", "/requests"] },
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

export function Rail({ badges }: { badges?: NavBadges }) {
  return <RailView pathname={usePathname()} badges={badges} />;
}

export function RailView({ pathname, badges = {} }: { pathname: string | null; badges?: NavBadges }) {
  return (
    <nav aria-label="Үндсэн цэс" className="flex flex-col gap-2 [@media(max-height:740px)]:gap-0">
      {RAIL.map((item) => {
        const active = isActive(item, pathname);
        const badge = badges[item.href];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative grid size-14 place-items-center rounded-[20px] transition-colors duration-200",
              focusRing,
              active ? "bg-accent-soft text-accent" : "text-ink-faint hover:text-ink",
            )}
          >
            <item.icon className="size-[22px]" />
            {badge ? (
              <span
                className={cn(
                  "absolute top-2 right-2 grid h-[18px] min-w-[18px] place-items-center rounded-full",
                  "bg-accent-mid px-1 text-[11px] font-semibold text-accent-ink",
                )}
              >
                <span className="sr-only">, хийх </span>
                {badge}
              </span>
            ) : null}
            <RailLabel>{item.label}</RailLabel>
          </Link>
        );
      })}
    </nav>
  );
}

/** The name of a rail icon, which comes out beside it under the pointer or the keyboard. */
export function RailLabel({ children }: { children: string }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute top-1/2 left-full z-30 ml-2 -translate-x-1 -translate-y-1/2 rounded-full bg-ink px-3.5 py-2",
        "text-[13px] font-medium whitespace-nowrap text-white opacity-0 transition duration-150",
        "group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100",
      )}
    >
      {children}
    </span>
  );
}

export function BottomNav({ badges }: { badges?: NavBadges }) {
  return <BottomNavView pathname={usePathname()} badges={badges} />;
}

export function BottomNavView({ pathname, badges = {} }: { pathname: string | null; badges?: NavBadges }) {
  return (
    <nav aria-label="Үндсэн цэс" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-5 rounded-[28px] bg-surface p-1.5 shadow-(--shadow-float)">
        {TABS.map((item) => {
          const active = isActive(item, pathname);
          const badge = badges[item.href];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex flex-col items-center gap-1 rounded-[22px] pt-2.5 pb-2 text-[11px] font-medium transition-colors",
                  focusRingInset,
                  active ? "bg-accent-soft text-accent-ink" : "text-ink-muted hover:text-ink",
                )}
              >
                <item.icon className={cn("size-[22px]", active ? "text-accent" : "text-ink-faint")} />
                {item.label}
                {badge ? (
                  <span
                    className={cn(
                      "absolute top-1.5 left-1/2 ml-1.5 grid h-[17px] min-w-[17px] place-items-center",
                      "rounded-full bg-accent-mid px-1 text-[10px] font-semibold text-accent-ink",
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
