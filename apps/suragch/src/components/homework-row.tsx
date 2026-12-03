import { homeworkSkillLabels, type Enums } from "@eam/db";
import { Badge, cn, focusRingInset } from "@eam/ui";
import { BookOpen, ChevronRight, Headphones, Languages, Mic, PenLine, Shapes, SpellCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { Homework } from "@/lib/data";
import { dueLabel, homeworkState, type HomeworkState } from "@/lib/learning";

export const SKILL_ICONS: Record<Enums<"homework_skill">, LucideIcon> = {
  listening: Headphones,
  reading: BookOpen,
  writing: PenLine,
  speaking: Mic,
  vocabulary: Languages,
  grammar: SpellCheck,
  other: Shapes,
};

export function SkillIcon({ skill, className }: { skill: Enums<"homework_skill">; className?: string }) {
  const Icon = SKILL_ICONS[skill];
  return (
    <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-ink", className)}>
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

/** One homework in a list: skill, title, class, when it is due, and where it stands. */
export function HomeworkRow({ homework: h, now }: { homework: Homework; now: number }) {
  const state = homeworkState(h, now);
  const dueSoon = state === "todo" && new Date(h.due_at).getTime() - now < 36 * 3_600_000;
  return (
    <li>
      <Link href={`/homework/${h.id}`} className={cn("-mx-2 flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-sunken", focusRingInset)}>
        <SkillIcon skill={h.skill} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-ink">{h.title}</span>
          {/* What is still open shows when it is due; what is handed in shows the skill and the class. */}
          {state === "todo" || state === "overdue" ? (
            <span
              className={cn(
                "tabular block truncate text-[13px]",
                dueSoon ? "font-semibold text-warning" : state === "overdue" ? "text-negative" : "text-ink-muted",
              )}
            >
              {dueLabel(h.due_at, now)}
            </span>
          ) : (
            <span className="block truncate text-[13px] text-ink-muted">
              {homeworkSkillLabels[h.skill]}, {h.course_name}
            </span>
          )}
        </span>
        <span className="shrink-0">
          <HomeworkStatus state={state} score={h.score} maxScore={h.max_score} />
        </span>
        <ChevronRight className="size-4 shrink-0 text-ink-faint" aria-hidden />
      </Link>
    </li>
  );
}
