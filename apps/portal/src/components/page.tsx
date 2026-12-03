import { cn, focusRing, linkClasses } from "@eam/ui";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getMe, getVocabPlan } from "@/lib/data";
import { Avatar, StreakChip } from "./visuals";

/**
 * The top of every portal page. On a phone it is the page title on the canvas (the app bar above already carries the
 * brand); on a desktop it is a white bar across the content column that stays in view, with the streak, XP and avatar.
 */
export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="mb-5 lg:sticky lg:top-0 lg:z-20 lg:-mx-10 lg:mb-8 lg:border-b lg:border-line lg:bg-surface/95 lg:px-10 lg:py-4 lg:backdrop-blur">
      <div className="flex items-end justify-between gap-4 lg:items-center">
        <div className="min-w-0">
          {back ? (
            <Link
              href={back.href}
              className={cn("mb-1.5 -ml-1 inline-flex items-center gap-0.5 rounded-md text-[14px] font-medium text-ink-muted hover:text-ink", focusRing)}
            >
              <ChevronLeft className="size-4" aria-hidden />
              {back.label}
            </Link>
          ) : null}
          <h1 className="text-[26px] leading-tight font-bold tracking-[-0.02em] text-ink">{title}</h1>
          {description ? <p className="mt-1 text-[15px] text-ink-muted">{description}</p> : null}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {actions}
          <div className="hidden items-center gap-3 lg:flex">
            <Suspense fallback={<span className="h-9 w-40" />}>
              <HeaderStatus />
            </Suspense>
          </div>
        </div>
      </div>
    </header>
  );
}

/** Streak, XP and the avatar, linking to the profile. */
export async function HeaderStatus({ compact = false }: { compact?: boolean }) {
  const [{ me }, plan] = await Promise.all([getMe(), getVocabPlan()]);
  if (!me) return null;
  return (
    <>
      {plan ? <StreakChip days={plan.streak} /> : null}
      {compact ? null : (
        <span className="tabular inline-flex h-8 items-center rounded-full bg-sunken px-3 text-[13px] font-semibold text-ink">
          {me.xp} XP
          <span className="ml-1.5 font-normal text-ink-muted">{me.xp_level}-р түвшин</span>
        </span>
      )}
      <Link href="/me" aria-label="Миний профайл" className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <Avatar avatar={me.avatar} className="size-9 text-xl" />
      </Link>
    </>
  );
}

/** A white card. `action` sits at the right of the title row (usually a text link). */
export function Card({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-2xl border border-line bg-surface p-5 sm:p-6", className)}>
      {title ? (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
            {description ? <p className="mt-0.5 text-[13px] text-ink-muted">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** The green text link used in card headers ("Бүгд", "Нээх"). */
export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={cn(linkClasses, "text-[14px]")}>
      {children}
    </Link>
  );
}

export function Loading({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-64 animate-pulse rounded-2xl bg-sunken motion-reduce:animate-none", className)} />;
}

/** The student account exists but is not linked to a student record yet. */
export function NotLinked() {
  return (
    <Card>
      <p className="text-[15px] font-semibold text-ink">Сурагчийн бүртгэлтэй холбогдоогүй байна</p>
      <p className="mt-1 text-[14px] text-ink-muted">Сургалтын албанд хандаж бүртгэлээ холбуулна уу.</p>
    </Card>
  );
}
