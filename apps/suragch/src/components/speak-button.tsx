"use client";

import { cn, focusRing } from "@eam/ui";
import { Volume2 } from "lucide-react";
import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

function speak(text: string) {
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-GB";
  utterance.rate = 0.9;
  window.speechSynthesis.speak(utterance);
}

/** Says the word with the browser's English voice. Nothing is shown in browsers without speech. */
export function SpeakButton({ word, className }: { word: string; className?: string }) {
  // False on the server and in the first client render, so hydration matches; true afterwards where speech exists.
  const available = useSyncExternalStore(
    noSubscribe,
    () => "speechSynthesis" in window,
    () => false,
  );
  if (!available) return null;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        speak(word);
      }}
      aria-label={`${word} гэж дуудах`}
      className={cn("grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink", focusRing, className)}
    >
      <Volume2 className="size-[18px]" aria-hidden />
    </button>
  );
}
