import { formatDayMonth, isoWeekday, weekdayLabels } from "@eam/db";
import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { DayView, isDate } from "@/views/day";

export const metadata: Metadata = { title: "Өдрийн хуваарь" };

export default function DayPage({ params }: PageProps<"/schedule/day/[date]">) {
  return (
    <Suspense fallback={<PageHeader title="Өдөр" />}>
      <Day params={params} />
    </Suspense>
  );
}

async function Day({ params }: { params: PageProps<"/schedule/day/[date]">["params"] }) {
  const { date } = await params;
  return (
    <>
      <PageHeader title={isDate(date) ? formatDayMonth(date) : "Өдөр"} description={isDate(date) ? `${weekdayLabels[isoWeekday(date)]} гараг` : undefined} />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={420} />}>
          <DayView date={date} />
        </Suspense>
      </Panel>
    </>
  );
}
