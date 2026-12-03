import Link from "next/link";
import type { ReactNode } from "react";
import { ACADEMY } from "@/lib/academy";
import { Brand, Logo } from "./brand";
import { Contacts } from "./contacts";

/**
 * The small signed-out pages (forgotten password, the one-time link): the form, with the academy's contacts beside it on
 * a desktop, because the training office is who helps with both. The sign-in page itself is app/login.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="hidden flex-col justify-between bg-accent p-12 text-white lg:flex xl:p-16">
        <Link href="/login" className="flex w-fit items-center gap-3 rounded-lg text-[18px] font-bold focus-visible:outline-2 focus-visible:outline-white">
          <Logo onBlue className="size-20" sizes="80px" />
          {ACADEMY.name}
        </Link>
        <Contacts onBlue />
      </section>
      <section className="grid place-items-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden">
            <Brand />
          </div>
          <div className="mt-8 rounded-2xl border border-line bg-surface p-6 sm:p-7 lg:mt-0">{children}</div>
        </div>
      </section>
    </main>
  );
}
