"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartLegend, ChartTooltip, type Series } from "./chart-parts";
import { AXIS, GRID, formatTick, formatX, type ValueFormat, type XFormat } from "./format";

/** Vertical columns over time or categories. Thin (≤24px), 4px rounded tops, square at the baseline. */
export function ColumnChart({
  data,
  xKey,
  series,
  format = "number",
  xFormat = "none",
  height = 260,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: Series[];
  format?: ValueFormat;
  xFormat?: XFormat;
  height?: number;
}) {
  return (
    <div>
      <ChartLegend series={series} mark="rect" />
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="24%" margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey={xKey}
              tickFormatter={(v) => formatX(v, xFormat)}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              tick={{ fill: AXIS, fontSize: 12 }}
              interval="preserveStartEnd"
              minTickGap={8}
            />
            <YAxis
              tickFormatter={(v) => formatTick(v, format)}
              width={format === "mnt" ? 68 : 44}
              tickLine={false}
              axisLine={false}
              allowDecimals={format !== "number"}
              tick={{ fill: AXIS, fontSize: 12 }}
            />
            <Tooltip
              cursor={{ fill: "rgba(20, 33, 58, 0.05)" }}
              content={(props) => <ChartTooltip {...props} series={series} format={format} xFormat={xFormat} />}
            />
            {series.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
