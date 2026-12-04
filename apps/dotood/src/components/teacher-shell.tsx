import { roleLabels } from "@eam/db";
import { buttonClasses, cn, focusRing } from "@eam/ui";
import { Bell, CalendarDays, Search, Settings } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { DialogButton } from "@/components/dialog";
import { RailLinks } from "@/components/rail";
import { RAIL_PAD } from "@/components/rail-label";
import { SignOutButton } from "@/components/sign-out-button";
import { Count, TabBar } from "@/components/tab-bar";
import { TeacherRailNav } from "@/components/teacher-nav";
import { requireAccount, type CurrentUser } from "@/lib/auth";
import { getTeacherClasses } from "@/lib/data/teaching";
import { initials } from "@/lib/initials";
import { navFor } from "@/lib/nav";
import { meets } from "@/lib/when";

/**
 * The teacher's rail: icons that open into names while the pointer is on them, as for the rest of the staff, with every class
 * they teach below their sections. `data-teacher` gives the whole page their look (globals.css).
 */
export async function TeacherRail({ user }: { user: CurrentUser }) {
  const classes = await getTeacherClasses();
  return (
    <div data-teacher className={cn("flex min-h-0 flex-1 [scrollbar-width:none] flex-col overflow-x-hidden overflow-y-auto pt-1 pb-4", RAIL_PAD)}>
      <TeacherRailNav
        items={navFor(user)}
        classes={classes.map((c) => ({
          id: c.id,
          code: c.code,
          when: `${c.is_own ? "" : "Орлож буй, "}${meets(c)}`,
          toReview: c.to_review,
        }))}
        toReview={sumToReview(classes)}
      />
      <div className="mt-auto pt-6">
        <RailLinks items={[{ href: "/account", label: "Миний бүртгэл", icon: "account" }]} />
      </div>
    </div>
  );
}

const SQUARE = cn(
  "relative grid size-11 shrink-0 place-items-center rounded-button border border-line bg-surface text-ink-muted transition-colors",
  "hover:border-line-strong hover:text-ink",
  focusRing,
);

/** The bar over every page of a teacher: anything new, their students by name, and what waits for them. */
export function TeacherBar({ user, create }: { user: CurrentUser; create: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-6">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        {create}
        <Form action="/students" role="search" className="relative w-full max-w-80">
          <input
            type="search"
            name="q"
            maxLength={100}
            placeholder="Сурагч хайх"
            aria-label="Сурагч хайх"
            className={cn(
              "h-11 w-full rounded-button border border-line bg-surface pr-11 pl-4 text-[15px] text-ink placeholder:text-ink-muted hover:border-line-strong",
              "[&::-webkit-search-cancel-button]:hidden",
              focusRing,
            )}
          />
          <button
            type="submit"
            aria-label="Хайх"
            className={cn("absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-button text-ink-muted hover:text-ink", focusRing)}
          >
            <Search aria-hidden className="size-4" />
          </button>
        </Form>
      </div>
      <div className="flex shrink-0 items-center gap-2.5">
        <Link href="/schedule" aria-label="Хуваарь" title="Хуваарь" className={SQUARE}>
          <CalendarDays aria-hidden className="size-5" />
        </Link>
        <Link href="/teacher/homework?show=review" title="Шалгах даалгавар" className={SQUARE}>
          <Bell aria-hidden className="size-5" />
          <span className="sr-only">Шалгах даалгавар</span>
          <span className="absolute -top-1.5 -right-1.5">
            <Suspense fallback={null}>
              <ToReview />
            </Suspense>
          </span>
        </Link>
        <DialogButton
          title={user.fullName}
          description={`${roleLabels[user.role]}, ${user.email}`}
          size="sm"
          label={
            <span className="order-first hidden text-right leading-tight lg:block">
              <span className="block max-w-48 truncate text-[14px] font-semibold text-ink">{user.fullName}</span>
              <span className="block text-[13px] text-ink-muted">{roleLabels[user.role]}</span>
            </span>
          }
          icon={
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-[14px] font-semibold text-accent-strong">
              {initials(user.fullName)}
            </span>
          }
          triggerClassName={cn("ml-1.5 flex cursor-pointer items-center gap-3 rounded-full", focusRing)}
        >
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/account" className={buttonClasses({ variant: "secondary" })}>
              <Settings aria-hidden />
              Миний бүртгэл
            </Link>
            <SignOutButton />
          </div>
        </DialogButton>
      </div>
    </div>
  );
}

async function ToReview() {
  return <Count value={sumToReview(await getTeacherClasses())} label="Нийт" />;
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
      counts={{ "/teacher/homework": { value: sumToReview(classes), label: "шалгах" } }}
    />
  );
}

const sumToReview = (classes: { to_review: number }[]) => classes.reduce((total, c) => total + c.to_review, 0);
