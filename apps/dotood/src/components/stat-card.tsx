import { buttonClasses, cn, linkClasses } from "@eam/ui";
import Link from "next/link";
import type { ReactNode } from "react";

/** A figure tile from the reference dashboard: title with a green "Нээх" link, a large number, one line of context. */
export function StatCard({ title, value, note, href, tone }: { title: string; value: ReactNode; note?: ReactNode; href?: string; tone?: "negative" }) {
  return (
    <section className="flex flex-col rounded-xl border border-line bg-surface px-6 pt-5 pb-6">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-semibold tracking-[-0.01em] text-ink">{title}</h2>
        {href ? (
          <Link href={href} className={linkClasses}>
            Нээх
          </Link>
        ) : null}
      </header>
      <p className={cn("tabular mt-4 text-figure font-bold tracking-[-0.03em]", tone === "negative" ? "text-negative" : "text-ink")}>{value}</p>
      {note ? <p className="mt-2 text-[14px] text-ink-muted">{note}</p> : null}
    </section>
  );
}

/** The green call-to-action tile with a white pill button. */
export function ActionCard({ title, text, href, label }: { title: string; text: string; href: string; label: string }) {
  return (
    <section className="flex flex-col justify-between gap-5 rounded-xl bg-accent px-6 pt-5 pb-6 text-white">
      <div>
        <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
        <p className="mt-1.5 text-[15px] text-white/85">{text}</p>
      </div>
      <div>
        <Link href={href} className={buttonClasses({ variant: "inverse" })}>
          {label}
        </Link>
      </div>
    </section>
  );
}
