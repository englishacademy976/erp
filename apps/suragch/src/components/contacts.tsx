import { cn } from "@eam/ui";
import { ACADEMY, telHref } from "@/lib/academy";

const link = "rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

/** How to reach the academy, on the blue ground of the signed-out pages. */
export function Contacts({ large = false }: { large?: boolean }) {
  return (
    <address className={cn("grid gap-6 not-italic", large && "sm:grid-cols-2 lg:gap-10")}>
      <p className={cn("flex flex-col font-bold tracking-[-0.02em]", large ? "gap-2 text-[40px] leading-none sm:text-[52px]" : "text-[22px]")}>
        {ACADEMY.phones.map((phone) => (
          <a key={phone} href={telHref(phone)} className={cn(link, "w-fit")}>
            {phone}
          </a>
        ))}
      </p>
      <div className="flex flex-col gap-4 text-[15px] leading-relaxed">
        <p>
          <span className="block font-semibold">{ACADEMY.address.building}</span>
          <span className="text-accent-quiet">{ACADEMY.address.street}</span>
        </p>
        <p>
          <span className="block font-semibold">Facebook</span>
          <a href={ACADEMY.facebook.url} target="_blank" rel="noopener noreferrer" className={cn(link, "text-accent-quiet")}>
            {ACADEMY.facebook.label}
          </a>
        </p>
      </div>
    </address>
  );
}
