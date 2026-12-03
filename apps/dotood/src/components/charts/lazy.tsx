"use client";

import dynamic from "next/dynamic";

/**
 * Recharts is the heaviest client dependency. These wrappers load it in its own chunk after the page is interactive,
 * showing a quiet placeholder of the same height meanwhile, so charts never hold up the first paint.
 */
function ChartPlaceholder({ height = 240 }: { height?: number }) {
  return <div aria-hidden className="w-full animate-pulse rounded-lg bg-sunken motion-reduce:animate-none" style={{ height }} />;
}

export const ColumnChart = dynamic(() => import("./column-chart").then((m) => m.ColumnChart), {
  ssr: false,
  loading: () => <ChartPlaceholder height={260} />,
});

export const TrendChart = dynamic(() => import("./trend-chart").then((m) => m.TrendChart), {
  ssr: false,
  loading: () => <ChartPlaceholder height={240} />,
});
