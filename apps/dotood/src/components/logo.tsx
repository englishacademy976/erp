import { cn } from "@eam/ui";
import Image from "next/image";
import academyLogo from "@/assets/logo.webp";

/** The academy mark: an open book drawn as a solid cube-like shape, black on white. */
export function Logo({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" role="img" aria-label="Англи Хэлний Академи">
      <path d="M18 3 31 10.5v15L18 33 5 25.5v-15L18 3Z" fill="#111114" />
      <path d="M18 3 31 10.5 18 18 5 10.5 18 3Z" fill="#3a3a42" />
      <path d="M18 18v15L5 25.5v-15L18 18Z" fill="#1d1d22" />
      <path d="M11.5 13.2 18 17l6.5-3.8" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The academy's own logo on a white disc (its lettering is blue). */
export function AcademyMark({ className }: { className?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center rounded-full bg-[#fff]", className)}>
      <Image src={academyLogo} alt="" sizes="64px" loading="eager" className="size-[82%] object-contain" />
    </span>
  );
}
