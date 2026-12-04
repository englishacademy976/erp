import type { ReactNode } from "react";
import { RailLinks } from "@/components/rail";
import type { CurrentUser } from "@/lib/auth";
import { navFor } from "@/lib/nav";

/**
 * The director's sidebar: every section by name, always open, and nothing that adds or changes (no green +).
 * `data-director` widens the shell for it (globals.css).
 */
export function DirectorRail({ user, account }: { user: CurrentUser; account: ReactNode }) {
  return (
    <div data-director className="flex min-h-0 flex-1 flex-col">
      <nav aria-label="Үндсэн цэс" className="min-h-0 flex-1 [scrollbar-width:none] overflow-y-auto px-4 pt-5">
        <RailLinks items={navFor(user)} />
      </nav>
      <div className="shrink-0 border-t border-line px-4 py-4">{account}</div>
    </div>
  );
}
