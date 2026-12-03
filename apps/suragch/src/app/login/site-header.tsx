import { buttonClasses, cn, focusRing } from "@eam/ui";
import { Phone } from "lucide-react";
import { Logo } from "@/components/brand";
import { ACADEMY, telHref } from "@/lib/academy";

const LINKS = [
  ["#platform", "Платформ"],
  ["#first-visit", "Анх нэвтрэх"],
  ["#contact", "Холбоо барих"],
] as const;

/** The landing page's bar: it stays in view, so signing in is one tap away from anywhere on the page. */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1200px] items-center gap-3 px-4 sm:px-8 lg:h-[88px]">
        <a href="#top" className={cn("mr-auto flex min-w-0 items-center gap-3 rounded-xl", focusRing)}>
          <Logo className="lg:size-[68px]" sizes="72px" />
          <span className="max-w-[10rem] text-[14px] leading-tight font-bold text-accent lg:max-w-[11.5rem] lg:text-[16px]">{ACADEMY.name}</span>
        </a>
        <nav aria-label="Хуудасны хэсгүүд" className="hidden items-center md:flex">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} className={cn("rounded-full px-3.5 py-2 text-[15px] font-medium text-ink hover:text-accent", focusRing)}>
              {label}
            </a>
          ))}
        </nav>
        <a
          href={telHref(ACADEMY.phones[0])}
          className={cn(
            "hidden items-center gap-2 rounded-full px-3.5 py-2 text-[15px] font-semibold text-accent hover:bg-accent-soft lg:inline-flex",
            focusRing,
          )}
        >
          <Phone className="size-4" aria-hidden />
          {ACADEMY.phones[0]}
        </a>
        <a href="#sign-in" className={buttonClasses({ className: "h-11 px-5 text-[15px]" })}>
          Нэвтрэх
        </a>
      </div>
    </header>
  );
}
