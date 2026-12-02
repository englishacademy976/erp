import { Badge } from "@eam/ui";
import type { Tone } from "@eam/db";

/** A badge whose label and colour both come from the same enum maps in @eam/db. */
export function StatusBadge<T extends string>({ value, labels, tones }: { value: T | null | undefined; labels: Record<T, string>; tones: Record<T, Tone> }) {
  if (!value) return <span className="text-ink-faint">—</span>;
  return <Badge tone={tones[value]}>{labels[value]}</Badge>;
}
