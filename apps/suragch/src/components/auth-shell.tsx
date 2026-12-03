import { cn, focusRing } from "@eam/ui";
import Link from "next/link";
import type { ReactNode } from "react";
import { ACADEMY } from "@/lib/academy";
import { Logo } from "./brand";

const help = cn("rounded-sm font-medium text-accent underline-offset-4 hover:underline", focusRing);

/** Every signed-out page: the academy's logo, the form, and whom to ask for help. */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface px-4 py-8 sm:py-12">
      <div className="w-full max-w-[400px]">
        <Link href="/login" className={cn("mx-auto block w-fit rounded-3xl", focusRing)}>
          <Logo className="size-32 sm:size-40" sizes="160px" alt={ACADEMY.name} />
        </Link>
        <p className="mt-3 text-center text-[15px] text-ink-muted">Танхимын ангийн сурагчдын платформ</p>
        <div className="mt-7">{children}</div>
        <p className="mt-8 text-center text-[13px] text-ink-muted">
          Тусламж:{" "}
          <a href={`tel:+976${ACADEMY.phone.replace("-", "")}`} className={help}>
            {ACADEMY.phone}
          </a>{" "}
          эсвэл{" "}
          <a href={ACADEMY.facebook} target="_blank" rel="noopener noreferrer" className={help}>
            Facebook
          </a>
        </p>
      </div>
    </main>
  );
}

const TABS = [
  ["/login", "Нэвтрэх"],
  ["/sign-up", "Бүртгүүлэх"],
] as const;

/** The switch between signing in and signing up; the current one is the page's heading. */
export function AuthTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <div className="mb-6 grid grid-cols-2 rounded-full bg-sunken p-1 text-center text-[15px]">
      {TABS.map(([href, label]) =>
        href === current ? (
          <h1 key={href} className="rounded-full bg-surface py-2.5 font-semibold text-ink shadow-[0_1px_3px_rgb(17_17_20/0.12)]">
            {label}
          </h1>
        ) : (
          <Link key={href} href={href} className={cn("rounded-full py-2.5 font-medium text-ink-muted hover:text-ink", focusRing)}>
            {label}
          </Link>
        ),
      )}
    </div>
  );
}
