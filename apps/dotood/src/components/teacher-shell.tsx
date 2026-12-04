import { formatTime, weekdayShort } from "@eam/db";
import { buttonClasses, cn, focusRing } from "@eam/ui";
import { ClipboardPlus } from "lucide-react";
import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";
import { TabBar } from "@/components/tab-bar";
import { TeacherSideNav } from "@/components/teacher-nav";
import { requireAccount, type CurrentUser } from "@/lib/auth";
import { getTeacherClasses } from "@/lib/data/teaching";
import { initials } from "@/lib/initials";
import { navFor } from "@/lib/nav";

/**
 * The teacher's sidebar, in place of the icon rail the rest of the staff has: the one thing they do most (set homework),
 * their sections, and every class they teach. `data-sidebar` widens the shell (the `sidebar` variant in globals.css).
 */
export async function TeacherSidebar({ user }: { user: CurrentUser }) {
  const classes = await getTeacherClasses();
  const items = navFor(user).filter((item) => item.href !== "/teacher/classes");
  return (
    <div data-sidebar className="flex min-h-0 flex-1 flex-col">
      <div className="px-4 pt-5">
        <Link href="/teacher/homework/new" className={buttonClasses({ className: "h-11 w-full text-[15px]" })}>
          <ClipboardPlus aria-hidden />
          Даалгавар өгөх
        </Link>
      </div>
      <div className="min-h-0 flex-1 [scrollbar-width:thin] overflow-y-auto px-4 py-5">
        <TeacherSideNav
          items={items}
          classes={classes.map((c) => ({
            id: c.id,
            code: c.code,
            when: `${c.weekdays.map((d) => weekdayShort[d]).join(", ")} ${formatTime(c.start_time)}`,
            toReview: c.to_review,
            covering: !c.is_own,
          }))}
          toReview={sum(classes.map((c) => c.to_review))}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1 border-t border-line p-3">
        <Link href="/account" className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 hover:bg-sunken", focusRing)}>
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-[13px] font-semibold text-white">
            {initials(user.fullName)}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[14px] font-semibold text-ink">{user.fullName}</span>
            <span className="block truncate text-[12px] text-ink-muted">Багш, миний бүртгэл</span>
          </span>
        </Link>
        <SignOutButton compact />
      </div>
    </div>
  );
}

/** The teacher's tab bar on phones. Renders nothing for anyone else. */
export async function TeacherTabs() {
  const user = await requireAccount();
  if (user.role !== "teacher") return null;
  const classes = await getTeacherClasses();
  const order = ["/teacher", "/teacher/classes", "/teacher/homework", "/schedule"];
  const items = order.flatMap((href) => navFor(user).filter((item) => item.href === href));
  return (
    <TabBar
      // On phones a class page belongs to the classes tab.
      items={items.map((item) => (item.href === "/teacher/classes" ? { ...item, exact: false } : item))}
      counts={{ "/teacher/homework": { value: sum(classes.map((c) => c.to_review)), label: "шалгах" } }}
    />
  );
}

const sum = (values: number[]) => values.reduce((total, n) => total + n, 0);
