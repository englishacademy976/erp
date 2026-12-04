import { cn } from "@eam/ui";

export type DotState = "known" | "learning" | "new";

/** The day's words as dots: violet once known, amber while still being learned, empty until studied. Ten to a row, or 25 where there is room. */
export function WordDots({ states, className }: { states: DotState[]; className?: string }) {
  const known = states.filter((s) => s === "known").length;
  return (
    <div role="img" aria-label={`${states.length} үгээс ${known} нь цээжилсэн`} className={cn("grid w-fit grid-cols-10 gap-2 sm:grid-cols-25", className)}>
      {states.map((state, i) => (
        <span
          key={i}
          className={cn(
            "size-3.5 rounded-full transition-colors duration-300",
            state === "known" ? "bg-violet" : state === "learning" ? "bg-honey-deep" : "bg-lilac-mid/70",
          )}
        />
      ))}
    </div>
  );
}
