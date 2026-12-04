"use client";

import { useEffect, useRef } from "react";
import type { ActionState } from "@/lib/forms";

/** Runs once for every saved result. A plain effect would run again each time Next.js brings its hidden page back into view. */
export function useSaved(state: ActionState, onSaved: () => void) {
  const seen = useRef(state);
  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    if (state.ok) onSaved();
    // Only a new result counts, not a new callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}
