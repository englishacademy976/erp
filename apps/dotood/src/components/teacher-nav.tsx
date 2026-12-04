"use client";

import { cn, focusRingInset } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/nav";
import { isCurrent, NAV_ICONS } from "./nav-icons";
import { Count } from "./tab-bar";

// The teacher's sidebar, with every class they teach. It reads usePathname(), which is request data on dynamic routes, so it
// renders inside <Suspense> (see teacher-shell.tsx).

export type NavClass = { id: string; code: string; when: string; toReview: number; covering: boolean };

const HOMEWORK = "/teacher/homework";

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

      <div className="mt-7 mb-2 flex items-center justify-between pr-2 pl-3">
        <h2 className="text-[13px] font-semibold text-ink">Миний ангиуд</h2>
        <Link href="/groups/new" className={cn("rounded-full px-2 py-1 text-[13px] font-medium text-accent hover:text-accent-strong", focusRingInset)}>
          Анги нээх
        </Link>
      </div>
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
        <p className="px-3 text-[13px] text-ink-muted">«Анги нээх» дарж хуваариа оруулна.</p>
      )}
    </nav>
  );
}
