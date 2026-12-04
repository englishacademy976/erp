import { cn, Swallow } from "@eam/ui";
import type { CSSProperties } from "react";
import { ACADEMY } from "@/lib/academy";
import { Logo } from "./brand";

/** Where each swallow ends up, as a share of the sky, and how far back towards the sun its flight starts. */
const FLOCK = [
  { className: "top-[7%] left-[64%] w-[clamp(84px,17%,170px)]", from: "-70%, 130%", delay: "80ms" },
  { className: "top-[16%] left-[11%] w-[clamp(52px,10%,104px)]", from: "160%, 150%", delay: "200ms" },
  { className: "top-[47%] left-[84%] w-[clamp(40px,8%,78px)]", from: "-220%, 0%", delay: "320ms" },
  { className: "top-[66%] left-[5%] w-[clamp(34px,6%,62px)]", from: "280%, -90%", delay: "420ms" },
];

/** Rings of light around the sun, widest first, as multiples of its size. */
const GLOW = [5.2, 4, 3, 2.15];

/** A blue sky with the academy's logo as the sun and the logo's own swallows flying out of it, once, as the page opens. */
export function Sky({ className }: { className?: string }) {
  return (
    <div className={cn("relative isolate grid place-items-center overflow-hidden bg-accent", className)}>
      <div className="relative grid size-[min(46vw,27dvh)] place-items-center lg:size-[min(27vw,48dvh)] max-lg:[@media(max-height:700px)]:size-[17dvh]">
        {GLOW.map((scale) => (
          <span key={scale} aria-hidden className="absolute inset-0 -z-10 rounded-full bg-action/25" style={{ scale }} />
        ))}
        <span aria-hidden className="absolute inset-0 -z-10 scale-[1.2] rounded-full bg-sun" />
        <span className="grid size-full place-items-center rounded-full bg-white">
          <Logo className="size-[80%]" sizes="(min-width: 1024px) 24vw, 40vw" alt={ACADEMY.name} />
        </span>
      </div>
      {FLOCK.map((bird) => (
        <Swallow
          key={bird.className}
          className={cn("absolute animate-soar fill-white", bird.className)}
          style={{ "--soar-from": bird.from, animationDelay: bird.delay } as CSSProperties}
        />
      ))}
    </div>
  );
}
