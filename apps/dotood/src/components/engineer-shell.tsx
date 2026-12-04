import { buttonClasses, cn, focusRing, focusRingInset } from "@eam/ui";
import { Bell, CircleUserRound, KeyRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AccountSearch, Breadcrumb, EngineerSideNav } from "@/components/engineer-nav";
import { AcademyMark } from "@/components/logo";
import { SIDE_ITEM } from "@/components/rail-label";
import { SignOutButton } from "@/components/sign-out-button";
import { TabBar } from "@/components/tab-bar";
import { requireAccount, type CurrentUser } from "@/lib/auth";
import { getSystemOverview } from "@/lib/data/system";
import { navFor, type NavItem } from "@/lib/nav";

const ACCOUNT: NavItem = { href: "/account", label: "Миний бүртгэл", icon: "account" };

/**
 * The engineer's sidebar, after the client's second reference: a white card beside the page with a charcoal pill on the current
 * section. `data-console` gives the whole page that look (globals.css); `data-sidebar` widens the shell, as for teachers.
 */
export function EngineerSidebar({ user }: { user: CurrentUser }) {
  return (
    <div data-sidebar data-console className="flex min-h-0 flex-1 flex-col">
      <Link href="/system" className={cn("mx-3 flex shrink-0 items-center gap-3 border-b border-line px-2 py-4", focusRingInset)}>
        <AcademyMark className="size-9" />
        <span className="min-w-0 truncate text-[14px] font-medium text-ink">Англи Хэлний Академи</span>
      </Link>
      <div className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto p-3">
        <EngineerSideNav
          label="Үндсэн цэс"
          items={navFor(user)}
          errors={
            <Suspense fallback={null}>
              <ErrorCount className="h-5 min-w-5" />
            </Suspense>
          }
        />
        <h2 className="mt-6 mb-2 px-3 text-[12px] font-bold text-ink uppercase">Бүртгэл</h2>
        <EngineerSideNav label="Бүртгэл" items={[ACCOUNT]} />
        <SignOutButton className={cn(SIDE_ITEM, "mt-1 justify-start hover:bg-sunken [&_svg]:size-[18px]")} />
      </div>
      <div className="shrink-0 p-3">
        <Link href="/system/users/new" className={buttonClasses({ className: "w-full bg-linear-to-b from-accent to-accent-strong" })}>
          <KeyRound aria-hidden />
          Эрх олгох
        </Link>
      </div>
    </div>
  );
}

const ICON_LINK = cn("relative grid size-10 place-items-center rounded-lg text-ink-muted transition-colors hover:bg-line hover:text-ink", focusRing);

/** The bar over every page of the console: where you are, the account search, new errors and your own account. */
export async function EngineerBar() {
  const user = await requireAccount();
  if (user.role !== "engineer") return null;
  return (
    <div className="flex min-w-0 flex-1 items-center justify-between gap-6">
      <Breadcrumb items={[...navFor(user), ACCOUNT]} />
      <div className="flex shrink-0 items-center gap-1">
        <AccountSearch className="mr-3" />
        <Link href="/system/errors" title="Алдаа" className={ICON_LINK}>
          <Bell aria-hidden className="size-5" />
          <span className="sr-only">Алдаа</span>
          <Suspense fallback={null}>
            <ErrorCount className="absolute top-0.5 right-0.5 h-[18px] min-w-[18px]" />
          </Suspense>
        </Link>
        <Link href="/account" aria-label="Миний бүртгэл" title="Миний бүртгэл" className={ICON_LINK}>
          <CircleUserRound aria-hidden className="size-5" />
        </Link>
      </div>
    </div>
  );
}

/** Errors of the last 24 hours. The shell must stand even when the figures cannot be read. */
async function ErrorCount({ className }: { className: string }) {
  const overview = await getSystemOverview().catch(() => null);
  if (!overview?.errors_24h) return null;
  return (
    <span className={cn("tabular grid place-items-center rounded-full bg-negative px-1 text-[11px] font-semibold text-white", className)}>
      <span className="sr-only">24 цагт: </span>
      {overview.errors_24h}
    </span>
  );
}

/** The engineer's tab bar on phones; the rest of the menu is behind the button in the header. Nothing for anyone else. */
export async function EngineerTabs() {
  const user = await requireAccount();
  if (user.role !== "engineer") return null;
  return <TabBar items={navFor(user).slice(0, 4)} />;
}
