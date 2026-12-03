import type { ReactNode } from "react";
import { Brand } from "./brand";
import { WordDots, type DotState } from "./word-dots";

// A day partway through: the picture of "today" the portal is built around.
const DAY: DotState[] = Array.from({ length: 50 }, (_, i) => (i < 31 ? "known" : i < 37 ? "learning" : "new"));

/**
 * Signed-out pages (sign-in, forgotten password, the one-time link). Desktop: the academy's promise on the left with the
 * 50-word grid, the form on the right. Phone: the brand above the form.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="hidden flex-col justify-between border-r border-line bg-surface p-12 lg:flex xl:p-16">
        <Brand />
        <div>
          <WordDots states={DAY} size="lg" />
          <p className="mt-10 max-w-md text-[34px] leading-[1.15] font-bold tracking-[-0.025em] text-ink">Өдөр бүр 50 үг. Зургаан сарын дараа зорилтот оноо.</p>
          <p className="mt-4 max-w-md text-[16px] leading-relaxed text-ink-muted">
            Өдрийн үг, багшийн даалгавар, хуваарь, ахиц, сургалтын албатай харилцах хүсэлт бүгд нэг дор.
          </p>
        </div>
        <p className="text-[13px] text-ink-faint">Монголын Англи Хэлний Академи</p>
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
