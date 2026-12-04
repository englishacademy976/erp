import { addDays, ubToday } from "@eam/db";
import { Panel } from "@eam/ui";
import { ChartTable } from "@/components/charts/chart-table";
import { SERIES_COLORS } from "@/components/charts/format";
import { TrendChart } from "@/components/charts/lazy";
import { getClassWatch } from "@/lib/data/director";
import { VerdictBadge } from "./parts";

/** On a class's page, for the director: whether it is slipping, why, and its attendance week by week. Nothing for a class that is over. */
export async function ClassTrend({ id }: { id: string }) {
  const item = (await getClassWatch()).find((c) => c.group_id === id);
  if (!item) return null;
  const today = ubToday();
  const weeks = item.weeks.map((rate, i) => ({ week: addDays(today, -7 * (item.weeks.length - i) + 1), rate })).filter((w) => w.rate !== null);
  return (
    <Panel
      title={
        <span className="flex flex-wrap items-center gap-3">
          Ангийн байдал <VerdictBadge verdict={item.verdict} />
        </span>
      }
      description={item.reasons.join(". ") || "Сүүлийн 4 долоо хоногт онцын өөрчлөлтгүй."}
    >
      <TrendChart
        data={weeks}
        xKey="week"
        xFormat="week"
        format="percent"
        height={220}
        domain={[0, 100]}
        points
        series={[{ key: "rate", label: "Ирц", color: SERIES_COLORS[0] }]}
      />
      <ChartTable data={weeks} xKey="week" xFormat="week" format="percent" columns={[{ key: "rate", label: "Ирц" }]} />
    </Panel>
  );
}
