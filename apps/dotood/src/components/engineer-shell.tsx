import { buttonClasses, cn, Swallow } from "@eam/ui";
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EngineerSideNav } from "@/components/engineer-nav";
import { AcademyMark } from "@/components/logo";
import { SignOutButton } from "@/components/sign-out-button";
import { TabBar } from "@/components/tab-bar";
import { requireAccount, type CurrentUser } from "@/lib/auth";
import { getSystemOverview } from "@/lib/data/system";
import { initials } from "@/lib/initials";
import { navFor } from "@/lib/nav";

const focusOnBlue = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white";

/** Rings of light around the logo, widest first, as multiples of its size. */
const GLOW = [6.6, 4.6, 3, 1.9];

/**
 * The engineer's sidebar: the academy's sky, with its logo as the sun and one of the logo's swallows. `data-console` turns the
 * accent of the whole page blue (globals.css); `data-sidebar` widens the shell, as for teachers.
 */
export function EngineerSidebar({ user }: { user: CurrentUser }) {
  return (
    <div data-sidebar data-console className="relative isolate flex min-h-0 flex-1 flex-col text-white">
      <Link href="/system" className={cn("flex shrink-0 items-center gap-3.5 px-5 pt-6 pb-7", focusOnBlue)}>
        <span className="relative size-14 shrink-0">
          {GLOW.map((scale) => (
            <span key={scale} aria-hidden className="absolute inset-0 -z-10 rounded-full bg-white/[0.07]" style={{ scale }} />
          ))}
          <AcademyMark className="size-14" />
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block text-[16px] font-bold tracking-[-0.01em]">Инженер</span>
          <span className="mt-0.5 block text-[12.5px] text-white/75">Англи Хэлний Академи</span>
        </span>
      </Link>
      <div className="shrink-0 px-4">
        <Link href="/system/users/new" className={buttonClasses({ variant: "inverse", className: "h-11 w-full text-[15px] font-semibold" })}>
          <KeyRound aria-hidden />
          Эрх олгох
        </Link>
      </div>
      {/* Right padding is zero: the current page's tab runs into the page itself. */}
      <div className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto py-5 pl-4">
        <EngineerSideNav
          items={navFor(user)}
          errors={
            <Suspense fallback={null}>
              <ErrorCount />
            </Suspense>
          }
        />
      </div>
      <Swallow className="pointer-events-none absolute right-5 bottom-24 -z-10 w-40 fill-white/[0.13] [@media(max-height:680px)]:hidden" />
      <div className="flex shrink-0 items-center gap-1 p-3">
        <Link href="/account" className={cn("flex min-w-0 flex-1 items-center gap-3 rounded-xl p-2 transition-colors hover:bg-white/10", focusOnBlue)}>
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-white/15 text-[13px] font-semibold">
            {initials(user.fullName)}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[14px] font-semibold">{user.fullName}</span>
            <span className="mt-0.5 block truncate text-[12px] text-white/75">Миний бүртгэл</span>
          </span>
        </Link>
        <SignOutButton compact className="text-white/80 hover:bg-white/10 hover:text-white focus-visible:outline-white" />
      </div>
    </div>
  );
}

/** Errors of the last 24 hours. The sidebar must stand even when the figures cannot be read. */
async function ErrorCount() {
  const overview = await getSystemOverview().catch(() => null);
  if (!overview?.errors_24h) return null;
  return (
    <span className="tabular grid h-5 min-w-5 place-items-center rounded-full bg-negative px-1.5 text-[11px] font-semibold text-white">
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
