"use client";

import { cn, focusRingInset } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { HomeIcon, HomeworkIcon, MedalIcon, PersonIcon, ProgressIcon, RequestIcon, WordsIcon, type Icon } from "./icons";

type NavItem = { href: string; label: string; icon: Icon; also?: string[] };

/** The computer's rail: every section of the portal, as icons that open to their names. The student's own page is the avatar under it. */
const RAIL: NavItem[] = [
  { href: "/", label: "Нүүр", icon: HomeIcon },
  { href: "/words", label: "Өдрийн үг", icon: WordsIcon },
  { href: "/homework", label: "Даалгавар", icon: HomeworkIcon },
  { href: "/growth", label: "Growth", icon: ProgressIcon },
  { href: "/achievements", label: "Амжилт", icon: MedalIcon },
  { href: "/requests", label: "Хүсэлт", icon: RequestIcon },
];

/** The phone tab bar: the four daily sections and the profile, which leads to everything else. */
const TABS: NavItem[] = [
  { href: "/", label: "Нүүр", icon: HomeIcon },
  { href: "/words", label: "Үгс", icon: WordsIcon },
  { href: "/homework", label: "Даалгавар", icon: HomeworkIcon },
  { href: "/growth", label: "Growth", icon: ProgressIcon },
  { href: "/me", label: "Би", icon: PersonIcon, also: ["/schedule", "/achievements", "/requests"] },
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
    <nav aria-label="Үндсэн цэс" className="flex flex-col gap-1.5">
      {RAIL.map((item) => {
        const active = isActive(item, pathname);
        const badge = badges[item.href];
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-16 items-center gap-4 rounded-[22px] px-3 transition-colors duration-200",
              focusRingInset,
              active ? "bg-accent-soft text-accent" : "text-ink-muted hover:bg-sunken hover:text-ink",
            )}
          >
            <item.icon className="size-10 shrink-0" />
            {badge ? (
              <span
                className={cn(
                  "absolute top-1.5 left-10 grid h-5 min-w-5 place-items-center rounded-full",
                  "bg-accent-mid px-1 text-[12px] font-semibold text-accent-ink",
                )}
              >
                <span className="sr-only">, хийх </span>
                {badge}
              </span>
            ) : null}
            <RailLabel className={active ? "text-accent-ink" : "text-ink"}>{item.label}</RailLabel>
          </Link>
        );
      })}
    </nav>
  );
}

/** A name in the rail, there to read once the rail opens. */
export function RailLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "min-w-0 -translate-x-1 truncate text-[17px] font-medium opacity-0 transition duration-200",
        "rail-open:translate-x-0 rail-open:opacity-100 rail-open:delay-100",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Whether the page was last scrolled down, so the tab bar can make room for reading. A new page starts with the bar in place. */
function useScrolledDown(pathname: string | null) {
  const [last, setLast] = useState({ down: false, pathname });
  useEffect(() => {
    // A phone bounces past both ends of a page: that is not scrolling.
    const position = () => Math.min(Math.max(0, window.scrollY), document.documentElement.scrollHeight - window.innerHeight);
    let from = position();
    const onScroll = () => {
      const to = position();
      if (Math.abs(to - from) < 10) return; // a finger at rest
      setLast({ down: to > from && to > 60, pathname });
      from = to;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);
  return last.down && last.pathname === pathname;
}

export function BottomNav({ badges }: { badges?: NavBadges }) {
  const pathname = usePathname();
  return <BottomNavView pathname={pathname} badges={badges} away={useScrolledDown(pathname)} />;
}

export function BottomNavView({ pathname, badges = {}, away = false }: { pathname: string | null; badges?: NavBadges; away?: boolean }) {
  return (
    <nav
      aria-label="Үндсэн цэс"
      className={cn(
        "fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 transition-transform duration-300 ease-out lg:hidden",
        "has-focus-visible:translate-y-0", // reached with the keyboard, it comes back; a tapped tab does not hold it
        away && "translate-y-[calc(100%+3rem)]",
      )}
    >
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
                <item.icon className={cn("size-[26px]", active ? "text-accent" : "text-ink-faint")} />
                {item.label}
                {badge ? (
                  <span
                    className={cn(
                      "absolute top-1.5 left-1/2 ml-2 grid h-[17px] min-w-[17px] place-items-center",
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
