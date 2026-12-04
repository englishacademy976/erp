"use client";

import { useEffect, useRef } from "react";

const format = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit", second: "2-digit" });

/** Ulaanbaatar time to the hundredth. Written straight to the page, so nothing re-renders fifty times a second. */
export function HudClock({ className }: { className?: string }) {
  const time = useRef<HTMLSpanElement>(null);
  const hundredths = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      if (time.current) time.current.textContent = format.format(now);
      if (hundredths.current) hundredths.current.textContent = `.${String(Math.floor(now.getMilliseconds() / 10)).padStart(2, "0")}`;
    };
    tick();
    const timer = setInterval(tick, 50);
    return () => clearInterval(timer);
  }, []);
  return (
    <span aria-hidden className={className}>
      <span ref={time}>--:--:--</span>
      <span ref={hundredths} className="text-[0.55em] text-accent">
        .00
      </span>
    </span>
  );
}
