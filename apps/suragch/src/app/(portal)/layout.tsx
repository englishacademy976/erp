import { cn, focusRing } from "@eam/ui";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand";
import { BottomNav, BottomNavView, Rail, RailLabel, RailView, type NavBadges } from "@/components/nav";
import { HeaderStatus } from "@/components/page";
import { Avatar } from "@/components/visuals";
import { getHomework, getMe } from "@/lib/data";
import { requestNow } from "@/lib/clock";
import { homeworkState } from "@/lib/learning";

/**
 * The portal shell. Computer (lg and up): one white sheet on lavender, with a rail of icons that stays in view. Phone and tablet: the
 * sheet fills the screen, with the logo on top and a floating tab bar.
 * Nothing here awaits the session: the parts that need the student stream in behind their own boundaries.
 */
export default function PortalLayout({ children }: LayoutProps<"/">) {
  return (
    <div data-portal className="min-h-dvh lg:p-6">
      <div
        className={cn(
          "mx-auto min-h-dvh max-w-[1560px] bg-surface",
          "lg:grid lg:min-h-[calc(100dvh-3rem)] lg:grid-cols-[96px_minmax(0,1fr)] lg:rounded-[36px]",
        )}
      >
        <aside className="sticky top-6 hidden h-[calc(100dvh-3rem)] flex-col items-center py-6 lg:flex">
          <Link href="/" aria-label="Нүүр" className={cn("rounded-2xl", focusRing)}>
            <Logo className="size-14" />
          </Link>
          <div className="mt-10 mb-auto [@media(max-height:740px)]:mt-4">
            <Suspense fallback={<RailView pathname={null} />}>
              <RailWithBadges />
            </Suspense>
          </div>
          <Suspense fallback={<span className="size-12" />}>
            <RailStudent />
          </Suspense>
        </aside>

        <div className="min-w-0">
          <header className="flex h-[68px] items-center justify-between px-5 sm:px-8 lg:hidden">
            <Link href="/" aria-label="Нүүр" className={cn("rounded-xl", focusRing)}>
              <Logo className="size-12" />
            </Link>
            <div className="flex items-center gap-2">
              <Suspense fallback={null}>
                <HeaderStatus avatar />
              </Suspense>
            </div>
          </header>
          <main className="w-full px-5 pt-2 pb-32 sm:px-8 lg:py-10 lg:pr-10 lg:pl-5 xl:pr-12 xl:pl-6">{children}</main>
        </div>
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
  return { "/homework": homework.filter((h) => ["todo", "overdue"].includes(homeworkState(h, now))).length };
}

async function RailWithBadges() {
  return <Rail badges={await navBadges()} />;
}

async function BottomNavWithBadges() {
  return <BottomNav badges={await navBadges()} />;
}

async function RailStudent() {
  const { me } = await getMe();
  return (
    <Link href="/me" aria-label="Профайл ба тохиргоо" className={cn("group relative rounded-full", focusRing)}>
      <Avatar avatar={me?.avatar} className="size-12 text-[26px]" />
      <RailLabel>Профайл ба тохиргоо</RailLabel>
    </Link>
  );
}
