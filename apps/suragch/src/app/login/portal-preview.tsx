import { CoursePath } from "@/components/course-path";
import { SkillIcon } from "@/components/homework-row";
import { StreakChip } from "@/components/visuals";
import { dotsFromCounts, WordDots } from "@/components/word-dots";

const HOMEWORK = [
  { skill: "writing", title: "Writing Task 2", due: "Маргааш 23:00" },
  { skill: "listening", title: "Listening: Section 3", due: "Баасан 23:00" },
] as const;

/** The portal's home as it looks on a phone, drawn with its real parts and example data. Decoration: nothing in it works. */
export function PortalPreview() {
  return (
    <div
      aria-hidden
      inert
      className="w-[332px] overflow-hidden rounded-[44px] border-[9px] border-ink bg-paper shadow-[0_32px_64px_-32px_rgb(0_0_154/0.5)] select-none"
    >
      <div className="flex items-center justify-between border-b border-line bg-surface px-5 py-4">
        <span className="text-[17px] font-bold tracking-[-0.02em] text-ink">Сайн уу, Ану!</span>
        <StreakChip days={12} />
      </div>
      <div className="flex flex-col gap-3 p-3.5">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-[14px] font-semibold text-ink">Өдрийн 50 үг</p>
          <p className="tabular mt-2 text-[32px] leading-none font-bold tracking-[-0.03em] text-ink">
            31<span className="text-[16px] font-semibold text-ink-faint">/50</span>
          </p>
          <WordDots states={dotsFromCounts(50, 31)} className="mt-4" />
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-[14px] font-semibold text-ink">Хийх даалгавар</p>
          <ul className="mt-3 flex flex-col gap-3">
            {HOMEWORK.map((h) => (
              <li key={h.title} className="flex items-center gap-3">
                <SkillIcon skill={h.skill} />
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-medium text-ink">{h.title}</span>
                  <span className="block text-[12px] text-ink-muted">{h.due}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="-mb-20 rounded-2xl border border-line bg-surface p-4">
          <p className="mb-3 text-[14px] font-semibold text-ink">IELTS курс</p>
          <CoursePath course={{ start_date: "2026-09-01", end_date: "2027-02-28" }} now={Date.UTC(2026, 11, 3)} />
        </div>
      </div>
    </div>
  );
}
