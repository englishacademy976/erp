import { cn } from "@eam/ui";
import Image from "next/image";
import logo from "@/assets/logo.webp";
import { ACADEMY } from "@/lib/academy";

/** The academy's logo. Its lettering is blue, so it belongs on white. */
export function Logo({ className, sizes = "64px", alt = "" }: { className?: string; sizes?: string; alt?: string }) {
  return <Image src={logo} alt={alt} sizes={sizes} loading="eager" className={cn("size-14 shrink-0 object-contain", className)} />;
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
