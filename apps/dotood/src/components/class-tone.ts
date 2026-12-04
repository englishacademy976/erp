const TONES = [
  { tile: "bg-sun text-ink", soft: "bg-sun-soft text-sun-ink" },
  { tile: "bg-rose text-white", soft: "bg-rose-soft text-rose-ink" },
  { tile: "bg-teal text-white", soft: "bg-teal-soft text-teal-ink" },
  { tile: "bg-accent text-white", soft: "bg-accent-soft text-accent-strong" },
  { tile: "bg-violet text-white", soft: "bg-violet-soft text-violet" },
] as const;

/** The colour a class wears, by its place in the teacher's list: the same in the rail and on their home. */
export const classTone = (index: number) => TONES[index % TONES.length]!;

/** What stands on a class's tile: its first letter and its number, so "IELTS-12" is told from "IELTS-7". */
export const classMark = (code: string) => `${code.match(/\p{L}/u)?.[0] ?? ""}${code.match(/\d+(?=\D*$)/)?.[0].slice(-2) ?? ""}`.toUpperCase() || "?";
