import { homeworkSkillLabels, type Enums } from "@eam/db";
import { Badge, cn, focusRingInset } from "@eam/ui";
import { BookOpen, ChevronRight, Headphones, Languages, Mic, PenLine, Shapes, SpellCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { Homework } from "@/lib/data";
import { dueLabel, homeworkState, type HomeworkState } from "@/lib/learning";
import { TONES, type Tone } from "./tones";

export const SKILL_ICONS: Record<Enums<"homework_skill">, LucideIcon> = {
  listening: Headphones,
  reading: BookOpen,
  writing: PenLine,
  speaking: Mic,
  vocabulary: Languages,
  grammar: SpellCheck,
  other: Shapes,
};

const SKILL_TONES: Record<Enums<"homework_skill">, Tone> = {
  listening: "lilac",
  reading: "mint",
  writing: "orchid",
  speaking: "honey",
  vocabulary: "lilac",
  grammar: "honey",
  other: "sand",
};

export function SkillIcon({ skill, className }: { skill: Enums<"homework_skill">; className?: string }) {
  const Icon = SKILL_ICONS[skill];
  return (
    <span className={cn("grid size-12 shrink-0 place-items-center rounded-[18px]", TONES[SKILL_TONES[skill]].tile, className)}>
      <Icon className="size-5" aria-hidden />
    </span>
  );
}

export function HomeworkStatus({ state, score, maxScore }: { state: HomeworkState; score: number | null; maxScore: number | null }) {
  switch (state) {
    case "reviewed":
      return <Badge tone="green">{score != null ? `${score}${maxScore ? ` / ${maxScore}` : ""}` : "Дүгнэсэн"}</Badge>;
    case "submitted":
      return <Badge tone="blue">Илгээсэн</Badge>;
    case "overdue":
      return <Badge tone="red">Хоцорсон</Badge>;
    default:
      return null;
  }
}

/** The button at the end of a row that opens something; the whole row is the link. */
export function Arrow() {
  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full bg-surface text-ink ring-1 ring-line-strong",
        "transition-colors group-hover:bg-ink group-hover:text-white group-hover:ring-ink",
      )}
    >
      <ChevronRight className="size-4" aria-hidden />
    </span>
  );
}

/** One homework in a list: skill, title, class, when it is due, and where it stands. */
export function HomeworkRow({ homework: h, now }: { homework: Homework; now: number }) {
  const state = homeworkState(h, now);
  const dueSoon = state === "todo" && new Date(h.due_at).getTime() - now < 36 * 3_600_000;
  return (
    <li>
      <Link href={`/homework/${h.id}`} className={cn("group -mx-2 flex items-center gap-4 rounded-[22px] px-2 py-2.5", focusRingInset)}>
        <SkillIcon skill={h.skill} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-[15px] leading-snug font-medium text-ink">{h.title}</span>
          {/* What is still open shows when it is due; what is handed in shows the skill and the class. */}
          {state === "todo" || state === "overdue" ? (
            <span
              className={cn("block truncate text-[13px]", dueSoon ? "font-medium text-orchid-ink" : state === "overdue" ? "text-negative" : "text-ink-muted")}
            >
              {dueLabel(h.due_at, now)}
            </span>
          ) : (
            <span className="block truncate text-[13px] text-ink-muted">
              {homeworkSkillLabels[h.skill]}, {h.course_name}
            </span>
          )}
        </span>
        {/* The line above already says how late an overdue one is. */}
        {state === "overdue" ? null : (
          <span className="shrink-0">
            <HomeworkStatus state={state} score={h.score} maxScore={h.max_score} />
          </span>
        )}
        <Arrow />
      </Link>
    </li>
  );
}
