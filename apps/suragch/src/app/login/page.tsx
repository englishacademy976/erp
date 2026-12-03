import { cn } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ACADEMY } from "@/lib/academy";
import { LoginForm } from "./login-form";
import { PortalPreview } from "./portal-preview";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";
import { WordTry } from "./word-try";

export const metadata: Metadata = {
  title: { absolute: `${ACADEMY.name} | Сурагчийн платформ` },
  description: `${ACADEMY.name}-гийн танхимын ангийн сурагчдын платформ.`,
};

/** What happens in the classroom, and where the student meets it again in the portal. */
const CLASS_TO_PORTAL = [
  ["Өдөрт 50 үг цээжилнэ", "Картаар давтаж, 10 асуултаар өөрийгөө шалгана"],
  ["Багш даалгавар өгнө", "Хариултаа илгээж, оноо ба багшийн тайлбарыг уншина"],
  ["Mock шалгалт өгнө", "Дөрвөн чадварын оноогоо зорилттойгоо харьцуулна"],
  ["Хичээлдээ ирнэ", "Хуваарь, танхим, ирцээ харж, чөлөөний хүсэлт илгээнэ"],
] as const;

const FIRST_VISIT = [
  "Сургалтын албанаас өөрийн нэвтрэх QR код эсвэл холбоосоо авна.",
  "Утсаараа нээж, өөрийн нууц үгийг сонгоно.",
  "Дараа нь имэйл, нууц үгээрээ энд нэвтэрнэ.",
];

/**
 * Where every signed-out visitor lands: the sign-in form first, then what the portal is. It is for students of the
 * academy's classroom courses, so there is no sign-up and no course advertising.
 */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div id="top" className="bg-surface">
      <SiteHeader />
      <main>
        <div
          className={cn(
            "mx-auto grid max-w-[1200px] grid-cols-1 gap-x-16 gap-y-8 px-4 pt-8 pb-14 sm:px-8",
            "lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-y-12 lg:pt-20 lg:pb-28",
          )}
        >
          <div>
            <h1 className="text-[38px] leading-[1.06] font-bold tracking-[-0.03em] text-balance text-accent sm:text-[58px] lg:text-[66px]">
              Танхимын ангийн сурагчдын платформ
            </h1>
            <p className="mt-5 max-w-[32rem] text-[17px] leading-relaxed text-ink-muted sm:text-[19px]">
              Өдрийн 50 үг, багшийн даалгавар, хичээлийн хуваарь, ахиц тань нэг дор.
            </p>
          </div>

          <section aria-labelledby="sign-in" className="self-start rounded-3xl bg-accent-soft p-6 sm:p-8 lg:row-span-2">
            <h2 id="sign-in" className="mb-5 scroll-mt-28 text-[24px] font-bold tracking-[-0.02em] text-ink">
              Нэвтрэх
            </h2>
            <Suspense fallback={<LoginForm />}>
              <LoginFormWithParams searchParams={searchParams} />
            </Suspense>
            <p className="mt-6 border-t border-accent/15 pt-4 text-[13px] leading-relaxed text-ink-muted">
              Нэвтрэх эрхийг зөвхөн танхимын ангид бүртгэлтэй сурагчдад сургалтын алба өгнө.
            </p>
          </section>

          <WordTry />
        </div>

        <section id="platform" aria-labelledby="together" className="scroll-mt-20 border-t border-line">
          <div className="mx-auto grid max-w-[1200px] items-center gap-20 px-4 py-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:py-28">
            <div className="min-w-0">
              <h2 id="together" className="max-w-[18ch] text-[30px] leading-[1.1] font-bold tracking-[-0.025em] text-balance text-ink sm:text-[44px]">
                Ангид сурсан бүхэн энд үргэлжилнэ
              </h2>
              <table className="mt-10 w-full text-left text-[15px] leading-snug sm:text-[18px]">
                <thead className="text-[14px] text-ink-muted">
                  <tr>
                    <th scope="col" className="w-[42%] pr-4 pb-3 font-medium">
                      Ангид
                    </th>
                    <th scope="col" className="pb-3 font-medium">
                      Платформд
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {CLASS_TO_PORTAL.map(([inClass, inPortal]) => (
                    <tr key={inClass} className="border-t border-line align-top">
                      <th scope="row" className="py-5 pr-4 font-semibold text-ink sm:py-6">
                        {inClass}
                      </th>
                      <td className="py-5 text-ink-muted sm:py-6">{inPortal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="hidden lg:block">
              <PortalPreview />
            </div>
          </div>
        </section>

        <section aria-labelledby="first-visit" className="bg-accent-soft">
          <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16 lg:py-24">
            <h2 id="first-visit" className="scroll-mt-32 text-[30px] leading-[1.1] font-bold tracking-[-0.025em] text-ink sm:text-[36px]">
              Анх удаа нэвтрэх үү?
            </h2>
            <ol className="flex flex-col gap-6">
              {FIRST_VISIT.map((step, i) => (
                <li key={step} className="flex gap-5 text-[16px] leading-relaxed text-ink sm:text-[18px]">
                  <span aria-hidden className="tabular w-6 shrink-0 font-bold text-accent-strong">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  return <LoginForm next={next} linkError={params.error === "link"} />;
}
