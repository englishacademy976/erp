import { Logo } from "./logo";

/** The academy mark with its name, for the sign-in and setup pages. */
export function Brand({ subtitle = "Сургалтын удирдлага" }: { subtitle?: string }) {
  return (
    <div className="flex items-center gap-3">
      <Logo size={40} />
      <span className="min-w-0 leading-tight">
        <span className="block text-[15px] font-semibold text-ink">Англи Хэлний Академи</span>
        <span className="block text-[13px] text-ink-muted">{subtitle}</span>
      </span>
    </div>
  );
}
