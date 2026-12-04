"use client";

import { cn, focusRing } from "@eam/ui";
import { useEffect, useRef, useState } from "react";

/** What the core says, line by line: in Mongolian on the screen, and aloud in whichever of the two languages the computer can speak. */
export type Briefing = { mn: string; en: string }[];

const LINE_MS = 2600;

/**
 * The heart of the engineer's console: a sphere of light inside its instruments. Pressing it reads out the state of the system.
 * The figures it reads are counts only, so nothing personal reaches a browser's speech service.
 */
export function HudCore({ status, alert, briefing }: { status: string; alert: boolean; briefing: Briefing }) {
  const [line, setLine] = useState<number | null>(null);
  const speaking = line !== null;

  // The lines follow one another on the clock; the voice follows on its own.
  useEffect(() => {
    if (line === null) return;
    const timer = setTimeout(() => setLine(line + 1 < briefing.length ? line + 1 : null), LINE_MS);
    return () => clearTimeout(timer);
  }, [line, briefing.length]);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  function toggle() {
    window.speechSynthesis?.cancel();
    if (speaking) return setLine(null);
    setLine(0);
    speak(briefing);
  }

  return (
    <div className="flex w-full flex-col items-center">
      <button
        type="button"
        onClick={toggle}
        aria-pressed={speaking}
        aria-label={speaking ? "Тайланг зогсоох" : "Системийн тайланг сонсох"}
        className={cn("relative aspect-square w-full max-w-[460px] cursor-pointer rounded-full 2xl:max-w-[560px]", focusRing)}
      >
        <Instruments />
        <Particles speaking={speaking} />
      </button>
      <p className={cn("mt-5 text-center text-[15px] font-bold tracking-[0.16em] uppercase", alert ? "text-warning" : "text-accent-strong")}>{status}</p>
      <p aria-live="polite" className="mt-2 min-h-10 max-w-[34ch] text-center text-[13px] leading-5 text-ink-muted">
        {speaking ? (
          <span key={line} className="inline-block animate-hud-line text-ink">
            {briefing[line].mn}
          </span>
        ) : (
          "Цөм дээр дарж тайлан сонсоно"
        )}
      </p>
    </div>
  );
}

/** Mongolian if the computer has a voice for it (Edge does), otherwise English, British for preference. */
function speak(briefing: Briefing) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  const voices = synth.getVoices();
  const find = (lang: string) => voices.find((v) => v.lang.toLowerCase().startsWith(lang));
  const mongolian = find("mn");
  const voice = mongolian ?? find("en-gb") ?? find("en");
  const words = new SpeechSynthesisUtterance(briefing.map((l) => (mongolian ? l.mn : l.en)).join(" "));
  words.lang = voice?.lang ?? "en-GB";
  if (voice) words.voice = voice;
  words.pitch = 0.85;
  synth.speak(words);
}

/** Rings, ticks and arcs around the core, turning at their own pace. */
function Instruments() {
  const turn = "origin-center animate-spin motion-reduce:animate-none";
  return (
    <svg aria-hidden viewBox="0 0 400 400" fill="none" className="absolute inset-0 size-full overflow-visible stroke-accent">
      <circle cx="200" cy="200" r="198" strokeOpacity="0.22" />
      <circle cx="200" cy="200" r="122" strokeOpacity="0.16" />
      <g className={turn} style={{ animationDuration: "9s" }}>
        <path d="M200 2a198 198 0 0 1 171.5 99" strokeWidth="3" strokeOpacity="0.75" strokeLinecap="round" />
        <path d="M200 2a198 198 0 0 1 99 26.5" strokeWidth="7" strokeOpacity="0.25" />
      </g>
      <circle
        cx="200"
        cy="200"
        r="156"
        strokeWidth="7"
        strokeOpacity="0.6"
        strokeDasharray="2 12.335"
        className={turn}
        style={{ animationDuration: "120s", animationDirection: "reverse" }}
      />
      <g strokeWidth="1.5" strokeOpacity="0.55" className={turn} style={{ animationDuration: "38s" }}>
        <circle cx="200" cy="200" r="172" strokeDasharray="180 361 120 419" />
        <circle cx="200" cy="200" r="140" strokeDasharray="90 203 240 347" />
      </g>
    </svg>
  );
}

const COUNT = 720;

/** The sphere itself. It stands still for people who ask for less motion, and stops while the page is out of sight. */
function Particles({ speaking }: { speaking: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const loud = useRef(false);
  useEffect(() => {
    loud.current = speaking;
  }, [speaking]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    // Evenly spread over a sphere (a golden-angle spiral), each a little nearer or further than its neighbour.
    const points = Array.from({ length: COUNT }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / COUNT;
      const angle = i * 2.399963;
      const depth = 0.62 + 0.38 * Math.abs(Math.sin(i * 12.9898));
      const ring = Math.sqrt(1 - y * y) * depth;
      return { x: Math.cos(angle) * ring, y: y * depth, z: Math.sin(angle) * ring, size: 0.5 + 1.3 * Math.abs(Math.sin(i * 78.233)) };
    });
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let swell = 0;

    const draw = (time: number) => {
      const size = canvas.clientWidth;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, size, size);
      const middle = size / 2;
      const radius = size * 0.3;
      swell += ((loud.current ? 1 : 0) - swell) * 0.08;
      const beat = 1 + swell * (0.1 + 0.08 * Math.sin(time / 90) * Math.sin(time / 37));

      const turn = time / 7000;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      for (const p of points) {
        const x = p.x * cos - p.z * sin;
        const z = p.x * sin + p.z * cos;
        const near = (z + 1) / 2;
        ctx.globalAlpha = 0.16 + 0.74 * near;
        ctx.fillStyle = near > 0.82 ? "#d7faff" : "#5fe3ff";
        ctx.beginPath();
        ctx.arc(middle + x * radius * beat, middle + p.y * radius * beat, p.size * (0.6 + near), 0, 6.2832);
        ctx.fill();
      }

      const glow = ctx.createRadialGradient(middle, middle, 0, middle, middle, size * 0.2 * beat);
      glow.addColorStop(0, "rgba(255,255,255,1)");
      glow.addColorStop(0.18, "rgba(190,245,255,0.95)");
      glow.addColorStop(0.36, "rgba(70,205,240,0.5)");
      glow.addColorStop(1, "rgba(20,120,160,0)");
      ctx.globalAlpha = 1;
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);
      if (!still) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={ref} aria-hidden className="absolute inset-0 size-full" />;
}
