import { cn } from "@eam/ui";
import Link from "next/link";
import { Avatar } from "./visuals";

type Child = { student_id: string; first_name: string; avatar: string };

/** For a parent with several children at the academy: which child the screens show. */
export function ChildSwitcher({ kids, active, path }: { kids: Child[]; active: string; path: string }) {
  if (kids.length < 2) return null;
  return (
    <nav aria-label="Хүүхэд сонгох" className="mb-4 flex gap-2 overflow-x-auto">
      {kids.map((c) => (
        <Link
          key={c.student_id}
          href={`${path}?child=${c.student_id}`}
          aria-current={c.student_id === active ? "page" : undefined}
          className={cn(
            "flex shrink-0 items-center gap-2 rounded-full border px-3 py-1.5 text-[14px]",
            c.student_id === active ? "border-accent bg-accent-soft font-semibold text-ink" : "border-line bg-surface text-ink-muted",
          )}
        >
          <Avatar avatar={c.avatar} className="size-6 text-sm" />
          {c.first_name}
        </Link>
      ))}
    </nav>
  );
}
