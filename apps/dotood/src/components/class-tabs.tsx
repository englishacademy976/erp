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
const ACCESS = { path: "/access", label: "Сурагч нэмэх, эрх" };

/** The sections of one class; only its own teacher adds students. Render inside <Suspense>: the address is request data here. */
export function ClassTabs({ classId, own }: { classId: string; own: boolean }) {
  const pathname = usePathname();
  const base = `/teacher/classes/${classId}`;
  return (
    <nav aria-label="Ангийн хэсгүүд" className="-mx-4 mb-6 [scrollbar-width:none] overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1 rounded-xl border border-line bg-surface p-1 shadow-(--shadow-card)">
        {(own ? [...TABS, ACCESS] : TABS).map((tab) => {
          const active = pathname === `${base}${tab.path}`;
          return (
            <li key={tab.path}>
              <Link
                href={`${base}${tab.path}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "block rounded-button px-4 py-2 text-[14px] whitespace-nowrap transition-colors",
                  focusRing,
                  active ? "bg-accent-soft font-semibold text-accent-strong" : "text-ink-muted hover:text-ink",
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
