"use client";

import { Button, cn, focusRing } from "@eam/ui";
import { ArrowLeftRight, Check, CircleCheck, Eye, EyeOff, Flame, Layers, ListChecks, RotateCcw, Sparkles, Volume2, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { WordDots, type DotState } from "@/components/word-dots";
import type { VocabWord } from "@/lib/data";
import { markWord } from "./actions";

type Word = Pick<VocabWord, "word_id" | "word" | "phonetic" | "part_of_speech" | "meaning" | "example" | "known">;
type Mode = "cards" | "list" | "quiz";
type Marks = Record<number, boolean | null>;

const MODES: { id: Mode; label: string; icon: typeof Layers }[] = [
  { id: "cards", label: "Карт", icon: Layers },
  { id: "list", label: "Жагсаалт", icon: ListChecks },
  { id: "quiz", label: "Шалгалт", icon: Sparkles },
];

/** One day's words: flash cards, the full list and a ten-question check. Every mark is saved as it is made. */
export function Study({ day, isToday, words }: { day: number; isToday: boolean; words: Word[] }) {
  const [mode, setMode] = useState<Mode>("cards");
  const [marks, setMarks] = useState<Marks>(() => Object.fromEntries(words.map((w) => [w.word_id, w.known])));
  const [error, setError] = useState<string | null>(null);
  const [celebration, setCelebration] = useState<{ streak: number } | null>(null);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(settle.current ?? undefined), []);

  const states: DotState[] = words.map((w) => (marks[w.word_id] === true ? "known" : marks[w.word_id] === false ? "learning" : "new"));
  const knownCount = states.filter((s) => s === "known").length;

  const mark = useCallback(
    (wordId: number, known: boolean) => {
      const previous = marks[wordId] ?? null;
      setMarks((m) => ({ ...m, [wordId]: known }));
      setError(null);
      startTransition(async () => {
        const result = await markWord(wordId, known);
        if (!result.ok) {
          setMarks((m) => ({ ...m, [wordId]: previous }));
          setError(result.error);
          return;
        }
        if (result.justCompleted) setCelebration({ streak: result.streak });
        // The day list and totals beside the cards come from the server: refresh them once the student pauses.
        clearTimeout(settle.current ?? undefined);
        settle.current = setTimeout(() => router.refresh(), 1500);
      });
    },
    [marks, router],
  );

  return (
    <section className="flex min-w-0 flex-col gap-4" aria-label={`${day}-р өдрийн үгс`}>
      <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-[17px] font-semibold text-ink">{isToday ? "Өнөөдрийн үгс" : `${day}-р өдрийн үгс`}</h2>
            <p className="tabular mt-0.5 text-[14px] text-ink-muted">
              {knownCount} / {words.length} үг цээжилсэн
            </p>
          </div>
          <div role="tablist" aria-label="Цээжлэх арга" className="inline-flex rounded-full bg-sunken p-1">
            {MODES.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={mode === id}
                onClick={() => setMode(id)}
                className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors",
                  focusRing,
                  mode === id ? "bg-surface text-ink shadow-[0_1px_2px_rgb(17_17_20/0.08)]" : "text-ink-muted hover:text-ink",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </div>
        <WordDots states={states} className="mt-5" />
        {error ? (
          <p role="alert" className="mt-4 rounded-lg bg-negative-soft px-3 py-2 text-[13px] text-negative">
            {error}
          </p>
        ) : null}
      </div>

      {celebration ? <Celebration day={day} streak={celebration.streak} onClose={() => setCelebration(null)} /> : null}

      {mode === "cards" ? <Cards words={words} marks={marks} onMark={mark} /> : null}
      {mode === "list" ? <List words={words} marks={marks} onMark={mark} /> : null}
      {mode === "quiz" ? <Quiz words={words} marks={marks} onMark={mark} /> : null}
    </section>
  );
}

function Celebration({ day, streak, onClose }: { day: number; streak: number; onClose: () => void }) {
  const bonus = streak > 0 && streak % 7 === 0;
  return (
    <div role="status" className="animate-dialog-in rounded-2xl border border-accent/30 bg-accent-soft p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-white">
          <CircleCheck className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-semibold text-ink">{day}-р өдрийн үгээ бүгдийг цээжиллээ!</p>
          <p className="mt-1 text-[14px] text-ink">
            +15 XP{bonus ? " ба 7 хоногийн урамшуулал +50 XP" : ""}.{" "}
            <span className="inline-flex items-center gap-1 font-medium text-warning">
              <Flame className="size-4 fill-current" aria-hidden />
              {streak} өдөр дараалан
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className={cn("grid size-8 cursor-pointer place-items-center rounded-full text-ink-muted hover:bg-surface", focusRing)}
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

const noSubscribe = () => () => {};

/** The two answer buttons under a flash card (disabled until the card is turned). */
const ANSWER_BUTTON = "inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl text-[15px] disabled:cursor-default disabled:opacity-40";

/** Speaks the word with the browser's English voice, when the browser has one. */
function useSpeech() {
  // False on the server and in the first client render, so hydration matches; true afterwards where speech exists.
  const available = useSyncExternalStore(
    noSubscribe,
    () => "speechSynthesis" in window,
    () => false,
  );
  const speak = useCallback((text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-GB";
    utterance.rate = 0.9;
    window.speechSynthesis.speak(utterance);
  }, []);
  return { available, speak };
}

function SpeakButton({ word, className }: { word: string; className?: string }) {
  const { available, speak } = useSpeech();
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

type PartProps = { words: Word[]; marks: Marks; onMark: (wordId: number, known: boolean) => void };

/** Flash cards over the words not yet known: reveal, then "again" or "I know it". Space, ← and → work too. */
function Cards({ words, marks, onMark }: PartProps) {
  const [queue, setQueue] = useState(() => words.filter((w) => marks[w.word_id] !== true).map((w) => w.word_id));
  const [revealed, setRevealed] = useState(false);
  const [reversed, setReversed] = useState(false);
  const byId = useMemo(() => new Map(words.map((w) => [w.word_id, w])), [words]);
  const current = queue.length ? byId.get(queue[0]!) : undefined;

  const answer = useCallback(
    (known: boolean) => {
      if (!current) return;
      onMark(current.word_id, known);
      setRevealed(false);
      // Known words leave the deck; the rest go to the back for another round.
      setQueue((q) => (known ? q.slice(1) : [...q.slice(1), q[0]!]));
    },
    [current, onMark],
  );

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target instanceof HTMLElement ? e.target : null;
      if (target?.closest("input, textarea, select")) return;
      // Space and Enter keep their own meaning on a focused button or link.
      if ((e.key === " " || e.key === "Enter") && target?.closest("button, a, [role=button]")) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === "ArrowRight" && revealed) answer(true);
      else if (e.key === "ArrowLeft" && revealed) answer(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [answer, revealed]);

  if (!current) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <CircleCheck className="mx-auto size-10 text-positive" aria-hidden />
        <p className="mt-3 text-[17px] font-semibold text-ink">Энэ өдрийн бүх үгийг мэдэж байна</p>
        <p className="mt-1 text-[14px] text-ink-muted">Шалгалт хэсгээр өөрийгөө шалгаарай, эсвэл бүх картыг дахин давтаарай.</p>
        <Button variant="secondary" className="mt-5" onClick={() => setQueue(words.map((w) => w.word_id))}>
          <RotateCcw aria-hidden />
          Бүх картыг давтах
        </Button>
      </div>
    );
  }

  const front = reversed ? current.meaning : current.word;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 text-[13px] text-ink-muted">
        <span className="tabular">Үлдсэн {queue.length} карт</span>
        <button
          type="button"
          onClick={() => {
            setReversed((r) => !r);
            setRevealed(false);
          }}
          className={cn("inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 font-medium hover:bg-surface hover:text-ink", focusRing)}
        >
          <ArrowLeftRight className="size-4" aria-hidden />
          {reversed ? "Монгол → Англи" : "Англи → Монгол"}
        </button>
      </div>

      <div
        role="button"
        tabIndex={0}
        aria-label={revealed ? "Картыг эргүүлэх" : "Утгыг харах"}
        onClick={() => setRevealed((r) => !r)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.stopPropagation();
            setRevealed((r) => !r);
          }
        }}
        className={cn(
          "relative flex min-h-[300px] cursor-pointer flex-col items-center justify-center sm:min-h-[340px]",
          "rounded-3xl border border-line bg-surface px-6 py-10 text-center select-none",
          focusRing,
        )}
      >
        {!reversed ? <SpeakButton word={current.word} className="absolute top-4 right-4" /> : null}
        {current.part_of_speech && !reversed ? (
          <span className="mb-3 rounded-full bg-sunken px-2.5 py-0.5 text-[12px] font-medium text-ink-muted">{current.part_of_speech}</span>
        ) : null}
        <p className={cn("font-bold tracking-[-0.02em] text-ink", reversed ? "text-[26px] leading-snug" : "text-[40px] leading-tight sm:text-[48px]")}>
          {front}
        </p>
        {!reversed && current.phonetic ? <p className="mt-2 text-[16px] text-ink-muted">{current.phonetic}</p> : null}

        {revealed ? (
          <div className="mt-6 w-full max-w-md border-t border-line pt-6">
            {reversed ? (
              <p className="flex items-center justify-center gap-2 text-[30px] font-bold text-ink">
                {current.word}
                <SpeakButton word={current.word} />
              </p>
            ) : (
              <p className="text-[22px] font-semibold text-accent-strong">{current.meaning}</p>
            )}
            {current.example ? <p className="mt-3 text-[15px] leading-relaxed text-ink-muted">{current.example}</p> : null}
          </div>
        ) : (
          <p className="mt-8 text-[13px] text-ink-faint">Дарж утгыг нь харна уу</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={!revealed}
          onClick={() => answer(false)}
          className={cn(ANSWER_BUTTON, "border border-line-strong bg-surface font-medium text-ink hover:bg-sunken", focusRing)}
        >
          <RotateCcw className="size-4" aria-hidden />
          Дахин давтана
        </button>
        <button
          type="button"
          disabled={!revealed}
          onClick={() => answer(true)}
          className={cn(ANSWER_BUTTON, "bg-accent font-semibold text-white hover:bg-accent-strong", focusRing)}
        >
          <Check className="size-4" aria-hidden />
          Мэдэж байна
        </button>
      </div>
      <p className="hidden text-center text-[12px] text-ink-faint sm:block">Товчлуур: Space эргүүлэх, ← давтах, → мэдэж байна</p>
    </div>
  );
}

/** All the words at once, with a switch to hide the meanings and test yourself. */
function List({ words, marks, onMark }: PartProps) {
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState<Set<number>>(new Set());
  return (
    <div className="rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
        <p className="text-[13px] text-ink-muted">Мэдэх үгээ тэмдэглээрэй</p>
        <button
          type="button"
          onClick={() => {
            setHidden((h) => !h);
            setShown(new Set());
          }}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2 py-1 text-[13px] font-medium text-ink-muted hover:bg-sunken hover:text-ink",
            focusRing,
          )}
        >
          {hidden ? <Eye className="size-4" aria-hidden /> : <EyeOff className="size-4" aria-hidden />}
          {hidden ? "Утгыг харуулах" : "Утгыг нуух"}
        </button>
      </div>
      <ol className="divide-y divide-line">
        {words.map((w, i) => {
          const known = marks[w.word_id] === true;
          const veiled = hidden && !shown.has(w.word_id);
          return (
            <li key={w.word_id} className="flex items-start gap-3 px-5 py-3.5">
              <span className="tabular w-6 shrink-0 pt-0.5 text-right text-[13px] text-ink-faint">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[16px] font-semibold text-ink">{w.word}</span>
                  {w.phonetic ? <span className="text-[13px] text-ink-muted">{w.phonetic}</span> : null}
                  {w.part_of_speech ? <span className="text-[12px] text-ink-faint">{w.part_of_speech}</span> : null}
                </p>
                {veiled ? (
                  <button
                    type="button"
                    onClick={() => setShown((s) => new Set(s).add(w.word_id))}
                    className={cn("mt-1 cursor-pointer rounded-md bg-sunken px-2 py-0.5 text-[13px] text-ink-muted hover:text-ink", focusRing)}
                  >
                    Утгыг харах
                  </button>
                ) : (
                  <>
                    <p className="mt-0.5 text-[15px] text-ink">{w.meaning}</p>
                    {w.example ? <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">{w.example}</p> : null}
                  </>
                )}
              </div>
              <SpeakButton word={w.word} />
              <button
                type="button"
                onClick={() => onMark(w.word_id, !known)}
                aria-pressed={known}
                aria-label={known ? `${w.word}: мэдэх үгнээс хасах` : `${w.word}: мэдэж байна`}
                className={cn(
                  "grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border transition-colors",
                  focusRing,
                  known ? "border-accent bg-accent text-white" : "border-line-strong text-ink-faint hover:border-accent hover:text-accent",
                )}
              >
                <Check className="size-4" aria-hidden />
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

type Question = { word: Word; options: string[]; answer: string };

function shuffle<T>(items: T[]) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Ten questions from the day's words, those not yet known first: pick the meaning. Right marks the word known. */
function makeQuiz(words: Word[], marks: Marks): Question[] {
  const ordered = [...shuffle(words.filter((w) => marks[w.word_id] !== true)), ...shuffle(words.filter((w) => marks[w.word_id] === true))];
  return ordered.slice(0, Math.min(10, words.length)).map((word) => {
    const others = shuffle(words.filter((w) => w.word_id !== word.word_id && w.meaning !== word.meaning)).slice(0, 3);
    return { word, answer: word.meaning, options: shuffle([word.meaning, ...others.map((o) => o.meaning)]) };
  });
}

function Quiz({ words, marks, onMark }: PartProps) {
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  if (words.length < 4) return <p className="text-[14px] text-ink-muted">Шалгалт хийхэд дор хаяж 4 үг хэрэгтэй.</p>;

  if (!questions) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <Sparkles className="mx-auto size-9 text-accent" aria-hidden />
        <p className="mt-3 text-[17px] font-semibold text-ink">10 асуулттай шалгалт</p>
        <p className="mx-auto mt-1 max-w-sm text-[14px] text-ink-muted">Үг бүрийн зөв утгыг сонгоно. Зөв хариулсан үг цээжилсэнд тооцогдоно.</p>
        <Button className="mt-5" onClick={() => setQuestions(makeQuiz(words, marks))}>
          Шалгалт эхлүүлэх
        </Button>
      </div>
    );
  }

  const restart = () => {
    setQuestions(makeQuiz(words, marks));
    setIndex(0);
    setPicked(null);
    setScore(0);
  };

  if (index >= questions.length) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center">
        <p className="tabular text-[48px] leading-none font-bold text-ink">
          {score}
          <span className="text-[24px] text-ink-faint">/{questions.length}</span>
        </p>
        <p className="mt-3 text-[15px] text-ink-muted">
          {score === questions.length
            ? "Бүгдийг зөв хариуллаа!"
            : score >= questions.length * 0.7
              ? "Сайн байна. Алдсан үгсээ картаар давтаарай."
              : "Картаар дахин давтаад дахин оролдоорой."}
        </p>
        <Button variant="secondary" className="mt-5" onClick={restart}>
          <RotateCcw aria-hidden />
          Дахин шалгах
        </Button>
      </div>
    );
  }

  const q = questions[index]!;
  const choose = (option: string) => {
    if (picked) return;
    setPicked(option);
    const right = option === q.answer;
    if (right) setScore((s) => s + 1);
    if (right && marks[q.word.word_id] !== true) onMark(q.word.word_id, true);
    if (!right) onMark(q.word.word_id, false);
  };

  return (
    <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <p className="tabular text-[13px] text-ink-muted">
        {index + 1}/{questions.length} асуулт
      </p>
      <p className="mt-3 flex items-center gap-2 text-[32px] font-bold tracking-[-0.02em] text-ink">
        {q.word.word}
        <SpeakButton word={q.word.word} />
      </p>
      <ul className="mt-5 grid gap-2.5 sm:grid-cols-2">
        {q.options.map((option, i) => {
          const isAnswer = option === q.answer;
          const isPicked = option === picked;
          return (
            <li key={`${i}-${option}`}>
              <button
                type="button"
                onClick={() => choose(option)}
                disabled={picked !== null}
                className={cn(
                  "flex min-h-14 w-full cursor-pointer items-center gap-2 rounded-xl border px-4 py-3",
                  "text-left text-[15px] transition-colors disabled:cursor-default",
                  focusRing,
                  picked === null && "border-line-strong hover:border-accent hover:bg-accent-soft",
                  picked !== null && isAnswer && "border-positive bg-positive-soft text-positive",
                  picked !== null && isPicked && !isAnswer && "border-negative bg-negative-soft text-negative",
                  picked !== null && !isAnswer && !isPicked && "border-line text-ink-faint",
                )}
              >
                <span className="flex-1">{option}</span>
                {picked !== null && isAnswer ? <Check className="size-4 shrink-0" aria-hidden /> : null}
                {picked !== null && isPicked && !isAnswer ? <X className="size-4 shrink-0" aria-hidden /> : null}
              </button>
            </li>
          );
        })}
      </ul>
      {picked ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px] text-ink-muted">{q.word.example}</p>
          <Button
            onClick={() => {
              setIndex((i) => i + 1);
              setPicked(null);
            }}
          >
            {index + 1 === questions.length ? "Дүнгээ харах" : "Дараах"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
