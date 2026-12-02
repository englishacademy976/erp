import { formatDayMonth, isoWeekday, weekdayLabels } from "@eam/db";
import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { DayView, isDate } from "@/views/day";

export default function DayModal({ params }: PageProps<"/schedule/day/[date]">) {
  return (
    <Suspense
      fallback={
        <RouteModal title="Өдөр" size="md">
          <BodySkeleton height={360} />
        </RouteModal>
      }
    >
      <Day params={params} />
    </Suspense>
  );
}

async function Day({ params }: { params: PageProps<"/schedule/day/[date]">["params"] }) {
  const { date } = await params;
  const valid = isDate(date);
  return (
    <RouteModal title={valid ? formatDayMonth(date) : "Өдөр"} description={valid ? `${weekdayLabels[isoWeekday(date)]} гараг` : undefined} size="md">
      <Suspense fallback={<BodySkeleton height={360} />}>
        <DayView date={date} />
      </Suspense>
    </RouteModal>
  );
}
