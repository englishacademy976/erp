"use client";

import { cn } from "@eam/ui";
import { useLinkStatus } from "next/link";

/** A thin bar along the bottom of a card while the link it sits in is loading, so a click shows at once. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn("absolute inset-x-0 bottom-0 h-1 rounded-b-xl bg-accent opacity-0 transition-opacity delay-100", pending && "animate-pulse opacity-100")}
    />
  );
}
