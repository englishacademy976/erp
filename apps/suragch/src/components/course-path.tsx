import { courseStages, stageMonths, type CourseStage } from "@eam/core";
import { formatDayMonth } from "@eam/db";
import { cn } from "@eam/ui";
import { FILL, TRACK } from "@/components/visuals";
import { courseProgress, stageLabel, stageTone } from "@/lib/learning";

/**
 * The course as a row of its stages (grammar, academic reading, IELTS), each as wide as it is long, or of its months when it has
 * none. What is behind the student is filled, the current part fills as the days pass.
 */
export function CoursePath({ course, now }: { course: { start_date: string; end_date: string; stages: unknown }; now: number }) {
  const p = courseProgress(course, now);
  const stages = courseStages(course.stages);
  if (stages.length) return <StagePath stages={stages} course={course} now={now} />;
  const perMonth = p.total / p.months;
  return (
    <div className="@container">
      <ol className="flex gap-1.5" aria-label={`${p.months} сарын ${p.month}-р сар`}>
        {Array.from({ length: p.months }, (_, i) => {
          const fill = Math.min(1, Math.max(0, (p.elapsed - i * perMonth) / perMonth));
          const current = i + 1 === p.month && p.started && p.share < 1;
          return (
            <li key={i} className="min-w-0 flex-1">
              <div className="h-2.5 overflow-hidden rounded-full bg-accent-mid">
                <div className="h-full rounded-full bg-accent" style={{ width: `${fill * 100}%` }} />
              </div>
              <span className={cn("mt-1.5 block text-[12px]", current ? "font-semibold text-ink" : "text-ink-muted")}>
                {i + 1}
                {/* Six months side by side on a phone leave room for the number only. */}
                <span className={cn(p.months > 4 && "hidden @md:inline")}>-р сар</span>
              </span>
            </li>
          );
        })}
      </ol>
      <CourseDates course={course} done={p.share >= 1} />
    </div>
  );
}

function StagePath({ stages, course, now }: { stages: CourseStage[]; course: { start_date: string; end_date: string }; now: number }) {
  const p = courseProgress(course, now);
  const total = stageMonths(stages);
  const behind = p.share * total; // months of the programme already done
  return (
    <div>
      <ol className="flex gap-1.5">
        {stages.map((stage, i) => {
          const before = stageMonths(stages.slice(0, i));
          const fill = Math.min(1, Math.max(0, (behind - before) / stage.months));
          const current = p.started && p.share < 1 && behind >= before && behind < before + stage.months;
          return (
            <li key={stage.name} className="min-w-0" style={{ flex: `${stage.months} 1 0` }} aria-current={current ? "step" : undefined}>
              <div className={cn("h-2.5 overflow-hidden rounded-full", TRACK[stageTone(stage.name)])}>
                <div className={cn("h-full rounded-full", FILL[stageTone(stage.name)])} style={{ width: `${fill * 100}%` }} />
              </div>
              <span className={cn("mt-1.5 block text-[12px] leading-tight", current ? "font-semibold text-ink" : "text-ink-muted")}>
                {stageLabel(stage.name)}
                <span className="block font-normal">{stage.months} сар</span>
              </span>
            </li>
          );
        })}
      </ol>
      <CourseDates course={course} done={p.share >= 1} />
    </div>
  );
}

function CourseDates({ course, done }: { course: { start_date: string; end_date: string }; done: boolean }) {
  return (
    <p className="mt-3 flex justify-between gap-3 text-[13px] text-ink-muted">
      <span>Эхэлсэн: {formatDayMonth(course.start_date)}</span>
      <span>{done ? "Дууссан" : `Дуусах: ${formatDayMonth(course.end_date)}`}</span>
    </p>
  );
}
