import { cn } from "@eam/ui";

export type DotState = "known" | "learning" | "new";

/**
 * The day's words as dots, ten to a row: green once known, amber while still being learned, empty until studied.
 * Fifty words make the 10 x 5 block that is the portal's picture of "today".
 */
export function WordDots({
  states,
  size = "md",
  onDark = false,
  className,
}: {
  states: DotState[];
  size?: "sm" | "md" | "lg";
  onDark?: boolean;
  className?: string;
}) {
  const known = states.filter((s) => s === "known").length;
  return (
    <div
      role="img"
      aria-label={`${states.length} үгээс ${known} нь цээжилсэн`}
      className={cn("grid w-fit grid-cols-10", size === "sm" ? "gap-1" : size === "md" ? "gap-1.5" : "gap-2", className)}
    >
      {states.map((state, i) => (
        <span
          key={i}
          className={cn(
            "rounded-full transition-colors duration-300",
            size === "sm" ? "size-2" : size === "md" ? "size-3" : "size-4",
            state === "new"
              ? onDark
                ? "bg-white/20"
                : "bg-sunken shadow-[inset_0_0_0_1px_var(--color-line-strong)]"
              : state === "learning"
                ? onDark
                  ? "bg-sun"
                  : "bg-warning/70"
                : onDark
                  ? "bg-white"
                  : "bg-accent",
          )}
        />
      ))}
    </div>
  );
}

/** Dots from counts, for pages that only know how many words are known. */
export function dotsFromCounts(total: number, known: number): DotState[] {
  return Array.from({ length: total }, (_, i) => (i < known ? "known" : "new"));
}
