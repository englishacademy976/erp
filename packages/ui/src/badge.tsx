import type { HTMLAttributes } from "react";
import { cn } from "./cn";

export type BadgeTone = "neutral" | "blue" | "green" | "amber" | "red" | "violet" | "cyan";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-sunken text-ink-muted",
  blue: "bg-accent-soft text-accent",
  green: "bg-positive-soft text-positive",
  amber: "bg-warning-soft text-warning",
  red: "bg-negative-soft text-negative",
  violet: "bg-violet-soft text-violet",
  cyan: "bg-cyan-soft text-cyan",
};

export function Badge({ tone = "neutral", className, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", tones[tone], className)} {...props} />
  );
}
