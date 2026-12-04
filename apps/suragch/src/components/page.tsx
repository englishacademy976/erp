import { formatNumber } from "@eam/db";
import { cn, focusRing } from "@eam/ui";
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { getMe, getVocabPlan } from "@/lib/data";
import { cardClasses } from "./card";
import { MedalIcon } from "./icons";
import { TONES, type Tone } from "./tones";
import { Avatar, pill, StreakChip } from "./visuals";

/** The top of every portal page: its name, a line under it, and on a computer the student's streak and XP (a phone has them above). */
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
    <header className="mb-7 flex flex-wrap items-start justify-between gap-x-8 gap-y-4 lg:mb-10">
      <div className="min-w-0">
        {back ? (
          <Link
            href={back.href}
            className={cn("mb-2 -ml-1 inline-flex items-center gap-0.5 rounded-md text-[14px] font-medium text-ink-muted hover:text-ink", focusRing)}
          >
            <ChevronLeft className="size-4" aria-hidden />
            {back.label}
          </Link>
        ) : null}
        <h1 className="text-[28px] leading-[1.15] font-medium tracking-[-0.02em] text-balance text-ink lg:text-[34px]">{title}</h1>
        {description ? <p className="mt-2 text-[15px] leading-relaxed text-balance text-ink-muted lg:text-[16px]">{description}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {actions}
        <div className="hidden items-center gap-3 lg:flex">
          <Suspense fallback={<span className="h-11 w-40" />}>
            <HeaderStatus />
          </Suspense>
        </div>
      </div>
    </header>
  );
}

/** Days in a row and XP, and on a phone the avatar that leads to the profile. */
export async function HeaderStatus({ avatar = false }: { avatar?: boolean }) {
  const [{ me }, plan] = await Promise.all([getMe(), getVocabPlan()]);
  if (!me) return null;
  return (
    <>
      {plan ? <StreakChip days={plan.streak} /> : null}
      <Link href="/achievements" className={cn(pill, "bg-orchid text-orchid-ink transition-colors hover:bg-orchid-mid", focusRing)}>
        <MedalIcon className="size-[18px]" />
        {formatNumber(me.xp)} XP
        <span className="sr-only">, {me.xp_level}-р түвшин</span>
      </Link>
      {avatar ? (
        <Link href="/me" aria-label="Миний профайл" className={cn("rounded-full", focusRing)}>
          <Avatar avatar={me.avatar} className="size-11 text-2xl" />
        </Link>
      ) : null}
    </>
  );
}

function Count({ children }: { children?: number }) {
  if (!children) return null;
  return <span className="grid h-7 min-w-7 place-items-center rounded-full bg-sunken px-2 text-[13px] font-semibold text-ink">{children}</span>;
}

/** A section's name on the sheet, with how many things it holds. */
export function SectionTitle({ children, count, action, className }: { children: ReactNode; count?: number; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-4 flex min-h-9 items-center justify-between gap-3", className)}>
      <h2 className="flex items-center gap-2.5 text-[19px] font-semibold tracking-[-0.01em] text-ink">
        {children}
        <Count>{count}</Count>
      </h2>
      {action}
    </div>
  );
}

/** A card with its name inside. `action` sits at the right of the title row (usually a CardLink). */
export function Card({
  title,
  count,
  description,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  count?: number;
  description?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn(cardClasses, className)}>
      {title ? (
        <header className="mb-5 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2.5 text-[18px] leading-snug font-semibold tracking-[-0.01em] text-ink">
              {title}
              <Count>{count}</Count>
            </h2>
            {description ? <p className="mt-1 text-[14px] text-ink-muted">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}

/** One figure with its name, for a <dl>: on a pastel tile when it has a tone. */
export function Figure({ label, value, tone, className }: { label: string; value: ReactNode; tone?: Tone; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col-reverse justify-end gap-1", tone && cn("rounded-[20px] px-4 py-4", TONES[tone].card), className)}>
      <dt className="text-[13px] text-ink-muted">{label}</dt>
      <dd className="text-[24px] leading-tight font-medium tracking-[-0.01em] text-ink">{value}</dd>
    </div>
  );
}

/** Where a section leads: its name with a small arrow. */
export function CardLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-1 rounded-full text-[14px] font-medium text-ink-muted transition-colors hover:text-ink", focusRing)}
    >
      {children}
      <ChevronRight className="size-4" aria-hidden />
    </Link>
  );
}

export function Loading({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-64 animate-pulse rounded-[28px] bg-sunken motion-reduce:animate-none", className)} />;
}

/** The student account exists but is not linked to a student record yet. */
export function NotLinked() {
  return (
    <Card>
      <p className="text-[16px] font-semibold text-ink">Сурагчийн бүртгэлтэй холбогдоогүй байна</p>
      <p className="mt-1 text-[14px] text-ink-muted">Сургалтын албанд хандаж бүртгэлээ холбуулна уу.</p>
    </Card>
  );
}
