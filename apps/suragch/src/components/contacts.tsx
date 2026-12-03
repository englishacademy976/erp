import { cn, focusRing } from "@eam/ui";
import { ACADEMY, telHref } from "@/lib/academy";

/** How to reach the academy: large on the landing page's white footer, small on the blue side of the other signed-out pages (`onBlue`). */
export function Contacts({ onBlue = false }: { onBlue?: boolean }) {
  const link = cn("rounded-sm underline-offset-4 hover:underline", onBlue ? "focus-visible:outline-2 focus-visible:outline-white" : focusRing);
  const quiet = onBlue ? "text-accent-quiet" : "text-ink-muted";
  return (
    <address className={cn("grid gap-6 not-italic", !onBlue && "sm:grid-cols-2 lg:gap-10")}>
      <p className={cn("flex flex-col font-bold tracking-[-0.02em]", onBlue ? "text-[22px]" : "gap-2 text-[40px] leading-none text-accent sm:text-[52px]")}>
        {ACADEMY.phones.map((phone) => (
          <a key={phone} href={telHref(phone)} className={cn(link, "w-fit")}>
            {phone}
          </a>
        ))}
      </p>
      <div className="flex flex-col gap-4 text-[15px] leading-relaxed">
        <p>
          <span className="block font-semibold">{ACADEMY.address.building}</span>
          <span className={quiet}>{ACADEMY.address.street}</span>
        </p>
        <p>
          <span className="block font-semibold">Facebook</span>
          <a href={ACADEMY.facebook.url} target="_blank" rel="noopener noreferrer" className={cn(link, quiet)}>
            {ACADEMY.facebook.label}
          </a>
        </p>
      </div>
    </address>
  );
}
