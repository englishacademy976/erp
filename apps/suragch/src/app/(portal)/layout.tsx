import { cn, focusRing, focusRingInset } from "@eam/ui";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand";
import { BottomNav, BottomNavView, Rail, RailLabel, RailView, type NavBadges } from "@/components/nav";
import { HeaderStatus } from "@/components/page";
import { Avatar } from "@/components/visuals";
import { ACADEMY } from "@/lib/academy";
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
        {/* The column stays icon-wide; the panel in it widens over the page and folds away again. */}
        <aside className="sticky top-6 z-30 hidden h-[calc(100dvh-3rem)] lg:block">
          <div
            className={cn(
              "rail absolute inset-y-0 left-0 flex w-full flex-col overflow-hidden rounded-[36px] bg-surface px-4 py-6",
              "transition-[width,box-shadow] duration-200 ease-out rail-open:w-[272px] rail-open:shadow-(--shadow-float) rail-open:delay-100",
            )}
          >
            <Link href="/" aria-label="Нүүр" className={cn("flex items-center gap-3.5 rounded-2xl pl-1", focusRingInset)}>
              <Logo className="size-14" />
              <RailLabel className="text-[15px] leading-snug whitespace-normal text-ink">{ACADEMY.name}</RailLabel>
            </Link>
            <div className="mt-8 mb-auto">
              <Suspense fallback={<RailView pathname={null} />}>
                <RailWithBadges />
              </Suspense>
            </div>
            <Suspense fallback={<span className="size-14" />}>
              <RailStudent />
            </Suspense>
          </div>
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
    <Link href="/me" aria-label="Профайл ба тохиргоо" className={cn("flex items-center gap-3.5 rounded-full pl-1", focusRingInset)}>
      <Avatar avatar={me?.avatar} className="size-14 text-[30px]" />
      <RailLabel className="text-ink">{me ? (me.nickname ?? me.first_name) : "Профайл"}</RailLabel>
    </Link>
  );
}
