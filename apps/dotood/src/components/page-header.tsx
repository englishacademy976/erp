import { cn } from "@eam/ui";
import type { ReactNode } from "react";

/**
 * The page's header bar: a full-width white strip under which the page scrolls, with the title large and bold on the left
 * and the page's main actions on the right. It lines up with the logo cell of the rail.
 */
export function PageHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div
      className={cn(
        "sticky top-14 z-10 mb-6 flex min-h-[78px] flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line bg-surface py-3",
        "-mx-4 px-4 sm:-mx-6 sm:px-6 md:top-0 lg:-mx-8 lg:px-8",
        // The engineer and teachers have their own bar over the page, so the title stands on the canvas.
        "topbar:static topbar:min-h-0 topbar:border-0 topbar:bg-transparent topbar:pt-5 topbar:pb-0 md:topbar:pt-0",
      )}
    >
      <div className="min-w-0">
        <h1
          className={cn(
            "text-display font-bold tracking-[-0.025em] text-ink topbar:text-2xl topbar:tracking-[-0.015em]",
            "console:before:mr-3 console:before:text-ink-faint console:before:content-['$']",
          )}
        >
          {title}
        </h1>
        {description ? <div className="mt-0.5 text-[13px] text-ink-muted topbar:text-[15px]">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Placeholder for a page or dialog body while its data streams in. */
export function BodySkeleton({ height = 420 }: { height?: number }) {
  return <div aria-hidden className="animate-pulse rounded-xl bg-sunken motion-reduce:animate-none" style={{ height }} />;
}
