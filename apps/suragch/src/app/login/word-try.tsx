"use client";

import { cn } from "@eam/ui";
import { ArrowRight, Check, Eye } from "lucide-react";
import { useState } from "react";
import { SpeakButton } from "@/components/speak-button";
import { dotsFromCounts, WordDots } from "@/components/word-dots";

// From the first day's list (supabase/migrations/20261203001200_starter_vocabulary.sql).
const WORDS = [
  { word: "approach", phonetic: "/əˈprəʊtʃ/", meaning: "арга барил, хандлага", example: "We need a new approach to this problem." },
  { word: "benefit", phonetic: "/ˈbenɪfɪt/", meaning: "ашиг тус", example: "Regular exercise has many benefits." },
  { word: "establish", phonetic: "/ɪˈstæblɪʃ/", meaning: "байгуулах, тогтоох", example: "The university was established in 1942." },
  { word: "evident", phonetic: "/ˈevɪdənt/", meaning: "илэрхий, тодорхой", example: "It was evident that he was tired." },
  { word: "require", phonetic: "/rɪˈkwaɪə/", meaning: "шаардах", example: "The course requires a lot of practice." },
];

const PER_DAY = 50;
/** The example day is already under way, so the dots show what filling them looks like. */
const ALREADY = 27;
const button =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold transition-colors " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white [&_svg]:size-4";

/** A taste of the daily words on the sign-in page: turn a few real cards and watch the day's fifty dots fill. */
export function WordTry() {
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const current = WORDS[index];
  // The word on the card is the next dot, in the colour of the sun in the academy's logo.
  const dots = dotsFromCounts(PER_DAY, ALREADY + index).map((state, i) => (current && i === ALREADY + index ? "learning" : state));

  return (
    <section aria-label="Өдрийн үгээс туршаарай" className="rounded-3xl bg-accent p-6 text-white sm:p-8">
      <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex min-h-[216px] min-w-0 flex-col" aria-live="polite">
          {current ? (
            <>
              <p className="flex items-center gap-2 text-[40px] leading-none font-bold tracking-[-0.035em] sm:text-[52px]" lang="en">
                {current.word}
                <SpeakButton word={current.word} className="text-accent-quiet hover:bg-white/10 hover:text-white focus-visible:outline-white" />
              </p>
              <p className="mt-2 text-[15px] text-accent-quiet">{current.phonetic}</p>
              <p className="mt-4 text-[15px] text-accent-quiet" lang="en">
                {current.example}
              </p>
              <p className="mt-2 min-h-8 text-[21px] font-semibold">{shown ? current.meaning : null}</p>
              <button
                type="button"
                className={cn(button, "mt-auto self-start", shown ? "bg-white text-accent hover:bg-accent-soft" : "bg-white/15 text-white hover:bg-white/25")}
                onClick={() => {
                  if (shown) setIndex((i) => i + 1);
                  setShown(!shown);
                }}
              >
                {shown ? <Check aria-hidden /> : <Eye aria-hidden />}
                {shown ? "Цээжиллээ" : "Утгыг харах"}
              </button>
            </>
          ) : (
            <>
              <p className="text-[28px] leading-tight font-bold tracking-[-0.025em]">Өнөөдрийн үлдсэн {PER_DAY - ALREADY - WORDS.length} үг платформд байна</p>
              <p className="mt-2 max-w-xs text-[15px] text-accent-quiet">Нэвтэрч ороод үргэлжлүүлээрэй.</p>
              <button
                type="button"
                onClick={() => document.getElementById("email")?.focus()}
                className={cn(button, "mt-auto self-start bg-white text-accent hover:bg-accent-soft")}
              >
                Нэвтрэх
                <ArrowRight aria-hidden />
              </button>
            </>
          )}
        </div>
        <WordDots states={dots} size="lg" onDark className="shrink-0" />
      </div>
    </section>
  );
}
