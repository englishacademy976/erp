"use client";

import { cn, focusRing } from "@eam/ui";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { path: "", label: "Сурагчид" },
  { path: "/homework", label: "Гэрийн даалгавар" },
  { path: "/words", label: "Цээжилсэн үг" },
  { path: "/xp", label: "XP оноо" },
  { path: "/lessons", label: "Хичээл, ирц" },
];

/** The sections of one class. Render inside <Suspense>: the address is request data here. */
export function ClassTabs({ classId }: { classId: string }) {
  const pathname = usePathname();
  const base = `/teacher/classes/${classId}`;
  return (
    <nav aria-label="Ангийн хэсгүүд" className="-mx-4 mb-6 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1 rounded-full bg-sunken p-1">
        {TABS.map((tab) => {
          const active = pathname === `${base}${tab.path}`;
          return (
            <li key={tab.path}>
              <Link
                href={`${base}${tab.path}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-full px-4 py-1.5 text-[14px] whitespace-nowrap transition-colors",
                  focusRing,
                  active ? "bg-surface font-semibold text-ink shadow-sm" : "text-ink-muted hover:text-ink",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
