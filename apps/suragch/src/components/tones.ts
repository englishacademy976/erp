/** The five pastels of the portal (globals.css). Written out in full, because Tailwind only keeps class names it can read. */
export const TONES = {
  sand: { card: "bg-sand", tile: "bg-sand-mid text-sand-ink", ink: "text-sand-ink", light: "stroke-sand-mid", dark: "stroke-sand-deep" },
  mint: { card: "bg-mint", tile: "bg-mint-mid text-mint-ink", ink: "text-mint-ink", light: "stroke-mint-mid", dark: "stroke-mint-deep" },
  orchid: { card: "bg-orchid", tile: "bg-orchid-mid text-orchid-ink", ink: "text-orchid-ink", light: "stroke-orchid-mid", dark: "stroke-orchid-deep" },
  honey: { card: "bg-honey", tile: "bg-honey-mid text-honey-ink", ink: "text-honey-ink", light: "stroke-honey-mid", dark: "stroke-honey-deep" },
  lilac: { card: "bg-lilac", tile: "bg-lilac-mid text-lilac-ink", ink: "text-lilac-ink", light: "stroke-lilac-mid", dark: "stroke-lilac-deep" },
} as const;

export type Tone = keyof typeof TONES;
