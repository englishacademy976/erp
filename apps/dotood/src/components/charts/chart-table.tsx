import { formatValue, formatXLong, type ValueFormat, type XFormat } from "./format";

/** The same numbers as the chart, as a table, for screen readers and anyone who wants exact figures. */
export function ChartTable({
  data,
  xKey,
  columns,
  format,
  xFormat = "none",
}: {
  data: Record<string, unknown>[];
  xKey: string;
  columns: { key: string; label: string }[];
  format: ValueFormat;
  xFormat?: XFormat;
}) {
  return (
    <details className="group mt-3 text-[13px]">
      <summary className="cursor-pointer text-ink-muted select-none hover:text-ink">Хүснэгтээр харах</summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full">
          <thead className="text-left text-ink-muted">
            <tr>
              <th className="py-1 pr-3 font-medium">Хугацаа</th>
              {columns.map((c) => (
                <th key={c.key} className="py-1 pr-3 text-right font-medium">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} className="border-t border-line">
                <td className="py-1 pr-3">{formatXLong(row[xKey], xFormat)}</td>
                {columns.map((c) => (
                  <td key={c.key} className="tabular py-1 pr-3 text-right">
                    {formatValue(row[c.key], format)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
