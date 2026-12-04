"use client";

import { cn, focusRing, focusRingInset } from "@eam/ui";
import Form from "next/form";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import type { NavItem } from "@/lib/nav";
import { isCurrent, NAV_ICONS } from "./nav-icons";

export function EngineerSideNav({ label, items, errors }: { label: string; items: NavItem[]; errors?: ReactNode }) {
  const pathname = usePathname();
  return (
    <nav aria-label={label}>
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
                  "flex h-11 items-center gap-3 border-l-2 px-3 text-[13px] transition-colors",
                  focusRingInset,
                  active
                    ? "border-accent bg-linear-to-r from-accent-soft to-transparent font-bold text-accent-strong"
                    : "border-transparent text-ink-muted hover:bg-sunken hover:text-ink",
                )}
              >
                <Icon className="size-[18px] shrink-0" aria-hidden />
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

/** Where the engineer is: the console, then the section. */
export function Breadcrumb({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  const here = items.find((item) => isCurrent(pathname, item));
  return (
    <nav aria-label="Байршил" className="min-w-0">
      <ol className="flex items-center gap-2 text-[14px]">
        <li>
          <Link href="/system" className={cn("rounded text-ink-muted hover:text-ink", focusRing)}>
            Систем
          </Link>
        </li>
        {here ? (
          <li className="flex min-w-0 items-center gap-2">
            <span aria-hidden className="text-ink-muted">
              /
            </span>
            <span aria-current="page" className="truncate text-ink">
              {here.label}
            </span>
          </li>
        ) : null}
      </ol>
    </nav>
  );
}

/** Finds an account by name or Gmail, from any page of the console. */
export function AccountSearch({ className }: { className?: string }) {
  const q = useSearchParams().get("q") ?? "";
  return (
    <Form action="/system/users" role="search" className={cn("min-w-0", className)}>
      <input
        key={q}
        type="search"
        name="q"
        defaultValue={q}
        maxLength={100}
        placeholder="Нэр, Gmail хайх"
        aria-label="Данс хайх"
        className={cn(
          "h-10 w-full min-w-0 rounded-button border border-line-strong bg-transparent px-3 text-[14px] text-ink placeholder:text-ink-muted md:w-56",
          focusRing,
        )}
      />
    </Form>
  );
}
