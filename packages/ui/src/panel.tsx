import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/** A white card. Pass `title` for a header row with optional `actions` (usually a green text link). */
export function Panel({
  title,
  description,
  actions,
  className,
  bodyClassName,
  children,
  ...props
}: Omit<HTMLAttributes<HTMLElement>, "title"> & {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("rounded-xl border border-line bg-surface shadow-(--shadow-card)", className)} {...props}>
      {title ? (
        <header className="flex flex-wrap items-start justify-between gap-3 px-6 pt-5 pb-4">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
            {description ? <div className="mt-0.5 text-[13px] text-ink-muted">{description}</div> : null}
          </div>
          {actions ? <div className="flex items-center gap-3">{actions}</div> : null}
        </header>
      ) : null}
      <div className={cn(title ? "px-6 pb-6" : "p-6", bodyClassName)}>{children}</div>
    </section>
  );
}
