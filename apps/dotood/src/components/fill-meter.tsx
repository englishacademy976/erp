/** Seats taken out of capacity. Turns amber when nearly full and red when over. */
export function FillMeter({ value, max }: { value: number; max: number }) {
  const ratio = max > 0 ? value / max : 0;
  const color = ratio > 1 ? "var(--color-negative)" : ratio >= 0.85 ? "var(--color-warning)" : "var(--color-accent)";
  return (
    <div className="flex items-center gap-2.5">
      <span className="h-1.5 flex-1 rounded-full bg-sunken">
        <span className="block h-full rounded-full" style={{ width: `${Math.min(ratio, 1) * 100}%`, background: color }} />
      </span>
      <span className="tabular text-[13px] text-ink">
        {value}/{max}
      </span>
    </div>
  );
}
