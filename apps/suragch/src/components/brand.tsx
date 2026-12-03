import { cn } from "@eam/ui";
import Image from "next/image";
import logo from "@/assets/logo.webp";
import { ACADEMY } from "@/lib/academy";

/** The academy's logo. Its lettering is blue, so on a blue ground it sits on a white disc (`onBlue`). */
export function Logo({ className, onBlue = false, sizes = "64px" }: { className?: string; onBlue?: boolean; sizes?: string }) {
  return (
    <span className={cn("grid size-14 shrink-0 place-items-center", onBlue && "rounded-full bg-white", className)}>
      <Image src={logo} alt="" sizes={sizes} loading="eager" className={cn("object-contain", onBlue ? "size-[82%]" : "size-full")} />
    </span>
  );
}

/** The logo with the academy's name: the sidebar and the small signed-out pages. */
export function Brand() {
  return (
    <span className="flex items-center gap-3">
      <Logo />
      <span className="leading-tight">
        <span className="block max-w-[10.5rem] text-[14px] font-bold text-accent">{ACADEMY.name}</span>
        <span className="mt-0.5 block text-[12px] text-ink-muted">Сурагчийн платформ</span>
      </span>
    </span>
  );
}
