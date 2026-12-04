import { buttonClasses, cn, focusRing, focusRingInset } from "@eam/ui";
import { Bell, KeyRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { AccountSearch, Breadcrumb, EngineerSideNav } from "@/components/engineer-nav";
import { Lamp } from "@/components/hud";
import { HudClock } from "@/components/hud-clock";
import { AcademyMark } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";
import { TabBar } from "@/components/tab-bar";
import { requireAccount, type CurrentUser } from "@/lib/auth";
import { getSystemOverview } from "@/lib/data/system";
import { navFor, type NavItem } from "@/lib/nav";

const ACCOUNT: NavItem = { href: "/account", label: "Миний бүртгэл", icon: "account" };

/**
 * The engineer's sidebar, after the client's terminal reference: a name, the sections, and at the foot whether the system is well.
 * `data-console` turns the whole page into the dark instrument panel and widens the shell (globals.css).
 */
export function EngineerSidebar({ user }: { user: CurrentUser }) {
  return (
    <div data-console className="flex min-h-0 flex-1 flex-col">
      <Link href="/system" className={cn("flex shrink-0 items-center gap-3 border-b border-line px-5 py-4", focusRingInset)}>
        <AcademyMark className="size-10" />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[15px] font-bold tracking-[0.08em] text-accent">EAM_SYSTEM</span>
          <span className="mt-0.5 block truncate text-[11px] text-ink-muted">{user.fullName}</span>
        </span>
      </Link>
      <div className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto px-2 py-4">
        <EngineerSideNav
          label="Үндсэн цэс"
          items={[...navFor(user), ACCOUNT]}
          errors={
            <Suspense fallback={null}>
              <ErrorCount className="h-5 min-w-5" />
            </Suspense>
          }
        />
        <Link href="/system/users/new" className={buttonClasses({ className: "mt-5 w-full shadow-[0_0_18px_rgb(95_227_255/0.25)]" })}>
          <KeyRound aria-hidden />
          Эрх олгох
        </Link>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line px-5 py-3">
        <Suspense fallback={<span className="text-[12px] text-ink-muted">…</span>}>
          <SystemLamp />
        </Suspense>
        <SignOutButton compact />
      </div>
    </div>
  );
}

async function SystemLamp() {
  const overview = await getSystemOverview().catch(() => null);
  const well = overview !== null && overview.errors_24h === 0;
  return (
    <span className="flex min-w-0 items-center gap-2.5 text-[12px] whitespace-nowrap text-ink">
      <Lamp tone={well ? "good" : "warn"} />
      {well ? "Систем хэвийн" : "Анхаарах зүйлтэй"}
    </span>
  );
}

const ICON_LINK = cn("relative grid size-10 place-items-center text-ink-muted transition-colors hover:text-accent", focusRing);

/** The bar over every page of the console: where you are, the time, the account search and new errors. */
export function EngineerBar({ user }: { user: CurrentUser }) {
  return (
    <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-6 xl:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <Breadcrumb items={[...navFor(user), ACCOUNT]} />
      <HudClock className="tabular hidden text-[30px] leading-none tracking-[0.06em] text-accent-strong xl:block" />
      <div className="flex shrink-0 items-center justify-end gap-2">
        <AccountSearch />
        <Link href="/system/errors" title="Алдаа" className={ICON_LINK}>
          <Bell aria-hidden className="size-5" />
          <span className="sr-only">Алдаа</span>
          <Suspense fallback={null}>
            <ErrorCount className="absolute top-0.5 right-0.5 h-[18px] min-w-[18px]" />
          </Suspense>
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
