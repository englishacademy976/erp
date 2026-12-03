import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { NewTaskView } from "@/views/forms";

export const metadata: Metadata = { title: "Даалгавар нэмэх" };

export default function Page() {
  return (
    <>
      <PageHeader title="Даалгавар нэмэх" description="Хянах самбарын жагсаалт болон хуанлид харагдана." />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={220} />}>
          <NewTaskView />
        </Suspense>
      </Panel>
    </>
  );
}
