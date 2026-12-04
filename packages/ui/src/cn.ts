import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// The app's theme adds font sizes (text-display, text-figure). Without this, tailwind-merge takes them for colours and
// drops them when a colour class like text-ink follows.
const twMerge = extendTailwindMerge({
  extend: { theme: { radius: ["button"] }, classGroups: { "font-size": [{ text: ["display", "figure"] }] } },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** The keyboard focus ring of every custom control: the accent outline just outside the element. */
export const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
/** The same ring drawn inside the element, for rows and cells that touch their neighbours. */
export const focusRingInset = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";
