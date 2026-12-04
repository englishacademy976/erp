import { cn, focusRing } from "@eam/ui";

/**
 * A label in the desktop rail: hidden (but still the accessible name) while the rail shows icons only, faded in once the
 * rail has widened on hover. See the rail-open variant in globals.css.
 *
 * Lives outside rail.tsx because that is a client module, and the server-rendered layout uses this string too.
 */
export const RAIL_LABEL = "min-w-0 truncate opacity-0 transition-opacity duration-150 rail-open:opacity-100 rail-open:delay-150";

/** An entry of the engineer's sidebar, for its links (a client component) and the sign-out button (a server one). */
export const SIDE_ITEM = cn("flex h-10 w-full items-center gap-3 rounded-lg px-3 text-[14px] font-medium text-ink transition-colors", focusRing);
