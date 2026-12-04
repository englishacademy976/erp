import { cn, focusRing } from "@eam/ui";

/**
 * A label in the desktop rail: hidden (but still the accessible name) while the rail shows icons only, faded in once the
 * rail has widened on hover. See the rail-open variant in globals.css.
 *
 * Lives outside rail.tsx because that is a client module, and the server-rendered layout uses this string too.
 */
export const RAIL_LABEL = "min-w-0 truncate opacity-0 transition-opacity duration-150 rail-open:opacity-100 rail-open:delay-150";

/** A row of the rail: 44px high, so an icon in it sits centred in the narrow rail and stays put while its label appears. */
export const RAIL_ROW = cn(
  "flex h-11 w-full items-center gap-3 overflow-hidden rounded-xl px-[11px] text-[15px] text-ink transition-colors hover:bg-sunken",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
);

/** Centres the rail's 44px rows in its narrow column. */
export const RAIL_PAD = "px-[calc((var(--rail)-44px)/2)]";

/** An entry of the engineer's sidebar, for its links (a client component) and the sign-out button (a server one). */
export const SIDE_ITEM = cn("flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[14px] font-medium text-ink transition-colors", focusRing);
