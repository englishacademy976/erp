"use client";

import { cn, focusRingInset } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/nav";
import { isCurrent, NAV_ICONS } from "./nav-icons";

// The teacher's navigation: a sidebar that lists every class on desktop, a tab bar on phones. Both read usePathname(),
// which is request data on dynamic routes, so they render inside <Suspense> (see teacher-shell.tsx).

export type NavClass = { id: string; code: string; when: string; toReview: number; covering: boolean };

const HOMEWORK = "/teacher/homework";

function Count({ value, label }: { value: number; label: string }) {
  if (!value) return null;
  return (
    <span className="tabular grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-white">
      <span className="sr-only">{label}: </span>
      {value}
    </span>
  );
}

export function TeacherSideNav({ items, classes, toReview }: { items: NavItem[]; classes: NavClass[]; toReview: number }) {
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
                  "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] transition-colors",
                  focusRingInset,
                  active ? "bg-accent-soft font-semibold text-accent-strong" : "text-ink-muted hover:bg-sunken hover:text-ink",
                )}
              >
                <Icon className="size-5 shrink-0" aria-hidden strokeWidth={active ? 2.25 : 2} />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.href === HOMEWORK ? <Count value={toReview} label="шалгах" /> : null}
              </Link>
            </li>
          );
        })}
      </ul>

      <h2 className="mt-7 mb-2 px-3 text-[13px] font-semibold text-ink">Миний ангиуд</h2>
      {classes.length ? (
        <ul className="flex flex-col gap-0.5">
          {classes.map((c) => {
            const href = `/teacher/classes/${c.id}`;
            const active = isCurrent(pathname, { href });
            return (
              <li key={c.id}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2 transition-colors",
                    focusRingInset,
                    active ? "bg-accent-soft text-accent-strong" : "text-ink hover:bg-sunken",
                  )}
                >
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="tabular block truncate text-[14px] font-semibold">{c.code}</span>
                    <span className={cn("mt-0.5 block truncate text-[12px]", active ? "text-accent-strong" : "text-ink-muted")}>
                      {c.covering ? `Орлож буй, ${c.when}` : c.when}
                    </span>
                  </span>
                  <Count value={c.toReview} label="шалгах даалгавар" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="px-3 text-[13px] text-ink-muted">Сургалтын алба анги хуваарилмагц энд гарна.</p>
      )}
    </nav>
  );
}

export function TeacherTabBar({ items, toReview }: { items: NavItem[]; toReview: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Үндсэн цэс" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          // On phones a class page belongs to the classes tab.
          const active = isCurrent(pathname, item.href === "/teacher/classes" ? { href: item.href } : item);
          const Icon = NAV_ICONS[item.icon];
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
                {item.href === HOMEWORK && toReview ? (
                  <span className="absolute top-1 left-1/2 ml-2">
                    <Count value={toReview} label="шалгах" />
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
