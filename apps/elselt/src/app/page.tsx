import { cn, Swallow } from "@eam/ui";
import Image from "next/image";
import logo from "@/assets/logo.webp";
import { RegisterForm } from "@/components/register-form";
import { ACADEMY } from "@/lib/academy";

/** The programme as it runs: three stages, each as wide as it is long. */
const STAGES = [
  { name: "Дүрэм", months: 1.5, tone: "bg-sun" },
  { name: "Academic reading", months: 1.5, tone: "bg-action/70" },
  { name: "IELTS", months: 3, tone: "bg-brand" },
];

const STEPS = ["Нэр, утсаа үлдээнэ", "Бид залгаж анги, цагийг тохирно", "Хичээлдээ сууна"];

/**
 * The academy's admissions page: who it is and what it teaches on the left, the form on the right. On a phone or an upright
 * iPad the heading comes first, then the form, then the programme.
 */
export default function AdmissionsPage() {
  return (
    <div className="relative min-h-dvh overflow-hidden">
      {/* The logo's sun, rising behind the page. */}
      <div aria-hidden className="pointer-events-none absolute -top-40 -right-40 size-[520px] rounded-full bg-sun/12 blur-3xl" />
      <div aria-hidden className="bg-action/10 pointer-events-none absolute -bottom-48 -left-40 size-[520px] rounded-full blur-3xl" />

      <main
        className={[
          "relative mx-auto grid max-w-6xl gap-x-16 gap-y-8 px-5 pt-6 pb-12 sm:px-8 lg:px-10 lg:pt-12 lg:pb-16",
          "lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:[grid-template-areas:'intro_form'_'more_form']",
        ].join(" ")}
      >
        <section className="lg:[grid-area:intro]">
          <header className="flex items-center gap-3">
            <Image src={logo} alt="" sizes="64px" priority className="size-14 object-contain sm:size-16" />
            <p className="leading-tight">
              <span className="text-brand block text-[15px] font-bold sm:text-[16px]">{ACADEMY.name}</span>
              <span className="block text-[13px] text-ink-muted">{ACADEMY.nameMn}</span>
            </p>
          </header>
          <h1 className="mt-8 text-[34px] leading-[1.08] font-semibold tracking-[-0.03em] text-balance text-ink sm:text-[44px] lg:mt-14 lg:text-[54px]">
            Англи хэлээ анхан шатнаас <span className="text-action">IELTS</span> хүртэл
          </h1>
          <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-ink-muted sm:text-[18px]">
            6 сарын хөтөлбөр. Нэр, утсаа үлдээгээрэй: бид залгаж анги, цагийг тань хамт тохирно.
          </p>
        </section>

        <section
          aria-label="Бүртгүүлэх"
          className={cn(
            "rounded-[28px] bg-surface p-5 shadow-[0_24px_60px_-28px_rgb(16_40_120/0.35)] sm:p-8",
            "lg:sticky lg:top-10 lg:self-start lg:p-10 lg:[grid-area:form]",
          )}
        >
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-ink sm:text-[24px]">Сургалтад бүртгүүлэх</h2>
          <p className="mt-1 mb-6 text-[15px] text-ink-muted">Нэг минут л болно.</p>
          <RegisterForm />
        </section>

        <section className="flex flex-col gap-8 lg:[grid-area:more]">
          <div className="rounded-[24px] bg-surface/70 p-5 ring-1 ring-line backdrop-blur-sm sm:p-6">
            <h2 className="text-[16px] font-semibold text-ink">6 сарын хөтөлбөр</h2>
            <ol className="mt-4 flex gap-1.5">
              {STAGES.map((s) => (
                <li key={s.name} className="min-w-0" style={{ flex: `${s.months} 1 0` }}>
                  <span aria-hidden className={`block h-2.5 rounded-full ${s.tone}`} />
                  <span className="mt-2 block text-[14px] leading-tight font-medium text-ink">{s.name}</span>
                  <span className="block text-[13px] text-ink-muted">{s.months} сар</span>
                </li>
              ))}
            </ol>
          </div>
          <ol className="grid gap-3 sm:grid-cols-3">
            {STEPS.map((step, i) => (
              <li key={step} className="flex items-center gap-3 sm:flex-col sm:items-start">
                <span className="bg-brand grid size-9 shrink-0 place-items-center rounded-full text-[15px] font-semibold text-white">{i + 1}</span>
                <span className="text-[15px] leading-snug text-ink">{step}</span>
              </li>
            ))}
          </ol>
          <p className="flex items-center gap-3 text-[14px] text-ink-muted">
            <Swallow className="fill-brand w-7 shrink-0" />
            <span>
              Асуух зүйл байвал{" "}
              <a href={`tel:${ACADEMY.phone.replace(/\D/g, "")}`} className="hover:text-action font-semibold text-ink">
                {ACADEMY.phone}
              </a>
            </span>
          </p>
        </section>
      </main>
    </div>
  );
}
