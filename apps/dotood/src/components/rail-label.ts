/**
 * A label in the desktop rail: hidden (but still the accessible name) while the rail shows icons only, faded in once the
 * rail has widened on hover. See the rail-open variant in globals.css.
 *
 * Lives outside rail.tsx because that is a client module, and the server-rendered layout uses this string too.
 */
export const RAIL_LABEL = "min-w-0 truncate opacity-0 transition-opacity duration-150 rail-open:opacity-100 rail-open:delay-150";
