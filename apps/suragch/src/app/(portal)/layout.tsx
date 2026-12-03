import Link from "next/link";
import { Suspense } from "react";
import { Brand, BrandMark } from "@/components/brand";
import { BottomNav, BottomNavView, SettingsLink, SettingsLinkView, SideNav, SideNavView, type NavBadges } from "@/components/nav";
import { HeaderStatus } from "@/components/page";
import { SignOutIconButton } from "@/components/sign-out-button";
import { Avatar } from "@/components/visuals";
import { getHomework, getMe } from "@/lib/data";
import { requestNow } from "@/lib/clock";
import { homeworkState } from "@/lib/learning";

/**
 * The portal shell. Desktop (lg and up): a white sidebar with every section and the student at the bottom, and the page
 * on the grey canvas. Phone and tablet: an app bar at the top and a five-tab bar at the bottom.
 * Nothing here awaits the session: the parts that need the student stream in behind their own boundaries.
 */
export default function PortalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-line bg-surface lg:flex">
        <Link
          href="/"
          className="flex h-[72px] shrink-0 items-center px-6 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent"
        >
          <Brand />
        </Link>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-4 pb-4">
          <Suspense fallback={<SideNavView pathname={null} />}>
            <SideNavWithBadges />
          </Suspense>
          <div className="mt-auto pt-6">
            <Suspense fallback={<SettingsLinkView pathname={null} />}>
              <SettingsLink />
            </Suspense>
          </div>
        </div>
        <div className="shrink-0 border-t border-line p-4">
          <Suspense fallback={<div className="h-12" />}>
            <SidebarStudent />
          </Suspense>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6 lg:hidden">
          <Link href="/" aria-label="Нүүр" className="flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-accent">
            <BrandMark className="size-9 rounded-xl text-[17px]" />
            <span className="text-[15px] font-semibold text-ink">Сурагчийн портал</span>
          </Link>
          <div className="flex items-center gap-2">
            <Suspense fallback={null}>
              <HeaderStatus compact />
            </Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1160px] px-4 pt-5 pb-28 sm:px-6 lg:px-10 lg:pt-0 lg:pb-14">{children}</main>
      </div>

      <Suspense fallback={<BottomNavView pathname={null} />}>
        <BottomNavWithBadges />
      </Suspense>
    </div>
  );
}

async function navBadges(): Promise<NavBadges> {
  const homework = await getHomework();
  const now = await requestNow();
  const todo = homework.filter((h) => homeworkState(h, now) === "todo").length;
  return { "/homework": todo };
}

async function SideNavWithBadges() {
  return <SideNav badges={await navBadges()} />;
}

async function BottomNavWithBadges() {
  return <BottomNav badges={await navBadges()} />;
}

async function SidebarStudent() {
  const { user, me } = await getMe();
  return (
    <div className="flex items-center gap-3">
      <Link href="/me" className="flex min-w-0 flex-1 items-center gap-3 rounded-xl p-1 hover:bg-sunken focus-visible:outline-2 focus-visible:outline-accent">
        <Avatar avatar={me?.avatar} className="size-10 text-xl" />
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-[14px] font-semibold text-ink">{me ? (me.nickname ?? me.first_name) : user.fullName}</span>
          <span className="block truncate text-[12px] text-ink-muted">{me ? `${me.xp_level}-р түвшин, ${me.xp_title}` : user.email}</span>
        </span>
      </Link>
      <SignOutIconButton />
    </div>
  );
}
