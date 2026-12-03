import type { ReactNode } from "react";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="mb-4">
      <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">{title}</h1>
      {children ? <p className="mt-0.5 text-[14px] text-ink-muted">{children}</p> : null}
    </header>
  );
}

export function Card({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-4 ${className ?? ""}`}>
      {title ? <h2 className="mb-3 text-[15px] font-semibold text-ink">{title}</h2> : null}
      {children}
    </section>
  );
}

export function Loading() {
  return <div aria-hidden className="h-96 animate-pulse rounded-2xl bg-sunken motion-reduce:animate-none" />;
}
