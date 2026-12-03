import { cn } from "@eam/ui";

/** The academy's mark: a green tile with the E. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-11 shrink-0 place-items-center rounded-2xl bg-accent font-bold text-white", className ?? "text-[20px]")}>
      E
    </span>
  );
}

/** The academy mark and name: the sidebar and the sign-in pages. */
export function Brand() {
  return (
    <div className="flex items-center gap-3">
      <BrandMark className="size-10 rounded-xl text-[18px]" />
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold text-ink">Англи Хэлний Академи</span>
        <span className="block text-[13px] text-ink-muted">Сурагчийн портал</span>
      </span>
    </div>
  );
}
