import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { NewGroupView } from "@/views/forms";

export const metadata: Metadata = { title: "Анги нээх" };

export default function Page() {
  return (
    <>
      <PageHeader title="Анги нээх" description="Нэг удаад хэдэн ч анги нээж болно. Хичээлүүд хуваарьт автоматаар орно." />
      <Panel className="max-w-5xl">
        <Suspense fallback={<BodySkeleton height={560} />}>
          <NewGroupView />
        </Suspense>
      </Panel>
    </>
  );
}
