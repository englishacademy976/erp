import { cn } from "@eam/ui";
import type { CSSProperties } from "react";
import { ACADEMY } from "@/lib/academy";
import { Logo } from "./brand";

// The swallow from the academy's logo, traced: the body, and the feather beside its raised wing.
const SWALLOW =
  "M20.3 7.8C20.3 7.8 46.3 14.9 57.3 19C68.2 23.1 76.3 26.9 86 32.3C95.7 37.6 108.3 46.2 115.3 51C122.2 55.8 123.6 57.7 127.5 61.3" +
  "C131.4 64.8 138.5 72.5 138.5 72.5C138.5 72.5 148.5 65 153 62.3C157.5 59.5 160.9 57.7 165.5 56C170.1 54.3 176.1 52.6 180.5 52" +
  "C184.9 51.4 191.8 52.3 191.8 52.3C191.8 52.3 192 53.2 191.3 53.8C190.5 54.3 189 54.1 187 55.5C185 56.9 182.2 58.5 179.3 62.3" +
  "C176.3 66 172.5 71.8 169.3 78.3C166 84.8 161 95.6 160 101.3C159 106.9 164 107.8 163.5 112C163 116.3 159.3 122.4 156.8 126.8" +
  "C154.2 131.1 151.1 134.6 148 138C144.9 141.4 140.8 145.1 138.3 147C135.8 148.9 134.6 149.3 133 149.3C131.4 149.2 128.5 146.5 128.5 146.5" +
  "C128.5 146.5 126 149.3 123.3 151C120.5 152.8 115.9 155.3 111.8 157C107.6 158.7 102.8 160.3 98.3 161C93.8 161.8 88.9 161.9 84.8 161.5" +
  "C80.6 161.1 73.5 158.5 73.5 158.5C73.5 158.5 73.5 157.3 73.5 157.3C73.5 157.3 78.6 156.5 80.5 155.8C82.4 155 85 152.5 85 152.5" +
  "C85 152.5 78.2 151.4 75 150C71.8 148.6 65.8 144.3 65.8 144.3C65.8 144.3 70.6 144.4 73.3 143.8C75.9 143.1 81.5 140.3 81.5 140.3" +
  "C81.5 140.3 70.8 135.5 67.3 133C63.7 130.5 60 125.3 60 125.3C60 125.3 71.3 126.8 76.8 126.5C82.2 126.3 88.5 124.7 92.5 123.8" +
  "C96.5 122.8 98.1 122.2 100.8 121C103.4 119.8 106.5 118.1 108.5 116.8C110.5 115.4 112 114.3 113 113C114 111.8 116.6 113.8 114.8 109.3" +
  "C112.9 104.8 105.6 92.4 101.8 86C97.9 79.6 96.7 77.5 91.8 71C86.8 64.5 79.2 54.3 72.3 46.8C65.3 39.3 56.9 31.4 50.3 26" +
  "C43.6 20.6 37.5 17.1 32.5 14.3C27.5 11.4 22.5 10.1 20.5 9C18.5 7.9 20.3 7.8 20.3 7.8Z";
const FEATHER = "M6 45.5C28 45 50 47 70 51L108 107C85 80 50 52 6 45.5Z";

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
        <svg
          key={bird.className}
          aria-hidden
          viewBox="0 0 200 166"
          className={cn("absolute animate-soar fill-white", bird.className)}
          style={{ "--soar-from": bird.from, animationDelay: bird.delay } as CSSProperties}
        >
          <path d={SWALLOW} />
          <path d={FEATHER} />
        </svg>
      ))}
    </div>
  );
}
