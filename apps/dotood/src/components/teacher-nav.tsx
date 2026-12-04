"use client";

import { cn } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavItem } from "@/lib/nav";
import { classMark, classTone } from "./class-tone";
import { isCurrent, NAV_ICONS } from "./nav-icons";
import { RAIL_LABEL, RAIL_ROW } from "./rail-label";
import { Count } from "./tab-bar";

// The teacher's rail: their sections, then every class they teach. It reads usePathname(), which is request data on dynamic
// routes, so it renders inside <Suspense> (see teacher-shell.tsx).

export type NavClass = { id: string; code: string; when: string; toReview: number };

const CURRENT = "bg-accent-soft font-semibold text-accent-strong hover:bg-accent-soft";

export function TeacherRailNav({ items, classes, toReview }: { items: NavItem[]; classes: NavClass[]; toReview: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Үндсэн цэс">
      <ul className="flex flex-col gap-1">
        {items.map((item) => {
          const active = isCurrent(pathname, item);
          const Icon = NAV_ICONS[item.icon];
          const waiting = item.icon === "homework" ? toReview : 0;
          return (
            <li key={item.href} className="relative">
              <Link href={item.href} aria-current={active ? "page" : undefined} className={cn(RAIL_ROW, active ? CURRENT : "text-ink-muted hover:text-ink")}>
                <Icon className="size-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
                <span className={cn(RAIL_LABEL, "flex-1")}>{item.label}</span>
                <span className={RAIL_LABEL}>
                  <Count value={waiting} label="шалгах" />
                </span>
                {/* A dot on the icon while the rail is narrow; the number is there once it opens. */}
                {waiting ? (
                  <span aria-hidden className="absolute top-2 left-7 size-2.5 rounded-full border-2 border-surface bg-accent rail-open:hidden" />
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {classes.length ? (
        <ul aria-label="Миний ангиуд" className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
          {classes.map((c, i) => {
            const href = `/teacher/classes/${c.id}`;
            const active = isCurrent(pathname, { href });
            return (
              <li key={c.id}>
                <Link href={href} aria-current={active ? "page" : undefined} className={cn(RAIL_ROW, "px-2", active && CURRENT)}>
                  <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-button text-[11px] font-bold", classTone(i))}>
                    {classMark(c.code)}
                  </span>
                  <span className={cn(RAIL_LABEL, "flex-1 leading-tight")}>
                    <span className="block truncate text-[14px] font-semibold">{c.code}</span>
                    <span className={cn("tabular block truncate text-[12px] font-normal", active ? "text-accent-strong" : "text-ink-muted")}>{c.when}</span>
                  </span>
                  <span className={RAIL_LABEL}>
                    <Count value={c.toReview} label="шалгах даалгавар" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </nav>
  );
}
