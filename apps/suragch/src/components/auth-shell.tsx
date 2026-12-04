import { cn, focusRing } from "@eam/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { ACADEMY } from "@/lib/academy";
import { Sky } from "./sky";

const help = cn("rounded-sm font-semibold text-accent underline-offset-4 hover:underline", focusRing);

/**
 * Every signed-out page fills the screen: the sky with the logo, and the form. On a desktop they stand side by side; on a
 * phone the form is a sheet that rises over the sky, which takes whatever height the form leaves.
 */
export function AuthShell({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-accent lg:grid lg:grid-cols-[minmax(0,1.35fr)_minmax(440px,1fr)]">
      <Sky className="min-h-[38dvh] flex-1 pb-7 lg:min-h-0 lg:pb-0 max-lg:[@media(max-height:700px)]:min-h-[27dvh]" />
      <main
        className={cn(
          "relative -mt-7 flex flex-col justify-center rounded-t-[32px] bg-surface px-6 pt-8 pb-7 sm:px-10",
          "lg:mt-0 lg:rounded-none lg:px-16 lg:py-12",
        )}
      >
        <div className="mx-auto w-full max-w-[420px]">
          <h1 className="text-[28px] leading-[1.1] font-bold tracking-[-0.03em] text-balance text-accent lg:text-[42px]">{title}</h1>
          {description ? <p className="mt-2 text-[15px] leading-relaxed text-ink-muted lg:mt-4 lg:text-[17px]">{description}</p> : null}
          <div className="mt-6 lg:mt-10">{children}</div>
          <div className="mt-6 flex flex-wrap justify-between gap-x-3 text-[14px] text-ink-muted lg:mt-10">
            <p>
              Тусламж:{" "}
              <a href={`tel:+976${ACADEMY.phone.replace("-", "")}`} className={help}>
                {ACADEMY.phone}
              </a>{" "}
              эсвэл{" "}
              <a href={ACADEMY.facebook} target="_blank" rel="noopener noreferrer" className={help}>
                Facebook
              </a>
            </p>
            <Link href="/privacy" className={help}>
              Нууцлал
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
