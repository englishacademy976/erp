import { formatValue, SERIES_COLORS, type ValueFormat } from "./format";

export type BarListItem = { label: string; value: number; href?: string; note?: string };

/**
 * Horizontal bars in plain HTML: every value is printed, so there is nothing to hover for.
 * Label and value share a line and the bar runs underneath, so it stays readable in a narrow column.
 * Used for rankings (revenue by programme, teacher hours, the admissions funnel).
 */
export function BarList({ items, format = "number", color = SERIES_COLORS[0] }: { items: BarListItem[]; format?: ValueFormat; color?: string }) {
  const max = Math.max(...items.map((i) => i.value), 0);
  if (!items.length) return <p className="py-6 text-center text-[13px] text-ink-muted">Мэдээлэл алга.</p>;
  return (
    <ul className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.label} className="text-[13px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-ink" title={item.label}>
              {item.href ? (
                <a href={item.href} className="hover:underline">
                  {item.label}
                </a>
              ) : (
                item.label
              )}
            </span>
            <span className="tabular font-medium text-ink">
              {formatValue(item.value, format)}
              {item.note ? <span className="ml-1.5 font-normal text-ink-muted">{item.note}</span> : null}
            </span>
          </div>
          <div className="mt-1 h-2 rounded-r-[4px] bg-sunken">
            <div
              className="h-full rounded-r-[4px]"
              style={{ width: `${max ? Math.max((item.value / max) * 100, item.value > 0 ? 1.5 : 0) : 0}%`, background: color }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
