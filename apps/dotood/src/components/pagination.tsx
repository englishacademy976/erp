import { buttonClasses } from "@eam/ui";
import Link from "next/link";
import { PAGE_SIZE } from "@/lib/data/util";

/** Previous / next links that keep the current filters in the URL. */
export function Pagination({ page, total, params, basePath }: { page: number; total: number; params: Record<string, string | undefined>; basePath: string }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "page") qs.set(k, v);
    if (p > 1) qs.set("page", String(p));
    const s = qs.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <nav aria-label="Хуудаслалт" className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-[13px] text-ink-muted">
      <span className="tabular">
        {page} / {pages} хуудас, нийт {total}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Link className={buttonClasses({ variant: "secondary", size: "sm" })} href={href(page - 1)}>
            Өмнөх
          </Link>
        ) : null}
        {page < pages ? (
          <Link className={buttonClasses({ variant: "secondary", size: "sm" })} href={href(page + 1)}>
            Дараах
          </Link>
        ) : null}
      </div>
    </nav>
  );
}
