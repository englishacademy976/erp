"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartLegend, ChartTooltip, type Series } from "./chart-parts";
import { AXIS, GRID, formatTick, formatX, type ValueFormat, type XFormat } from "./format";

/** 2px lines over time; a single series gets a 10% wash under it, or with `points` a straight line with a dot on each value. */
export function TrendChart({
  data,
  xKey,
  series,
  format = "number",
  xFormat = "none",
  height = 240,
  domain,
  points = false,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: Series[];
  format?: ValueFormat;
  xFormat?: XFormat;
  height?: number;
  domain?: [number | "auto", number | "auto"];
  points?: boolean;
}) {
  const wash = series.length === 1 && !points;
  return (
    <div>
      <ChartLegend series={series} mark="line" />
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke={GRID} />
            <XAxis
              dataKey={xKey}
              tickFormatter={(v) => formatX(v, xFormat)}
              tickLine={false}
              axisLine={{ stroke: GRID }}
              tick={{ fill: AXIS, fontSize: 12 }}
              interval="preserveStartEnd"
              minTickGap={12}
            />
            <YAxis
              domain={domain ?? ["auto", "auto"]}
              tickFormatter={(v) => formatTick(v, format)}
              width={44}
              tickLine={false}
              axisLine={false}
              allowDecimals={format !== "number"}
              tick={{ fill: AXIS, fontSize: 12 }}
            />
            <Tooltip
              cursor={{ stroke: AXIS, strokeWidth: 1 }}
              content={(props) => <ChartTooltip {...props} series={series} format={format} xFormat={xFormat} />}
            />
            {series.map((s) => (
              <Area
                key={s.key}
                type={points ? "linear" : "monotone"}
                dataKey={s.key}
                name={s.label}
                stroke={s.color}
                strokeWidth={2}
                fill={s.color}
                fillOpacity={wash ? 0.1 : 0}
                dot={points ? { r: 3, strokeWidth: 0, fill: s.color, fillOpacity: 1 } : false}
                activeDot={{ r: 5, stroke: "#ffffff", strokeWidth: 2, fill: s.color }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
