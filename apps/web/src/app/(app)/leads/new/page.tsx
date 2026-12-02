import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { NewLeadView } from "@/views/forms";

export const metadata: Metadata = { title: "Элсэлтийн хүсэлт" };

export default function Page() {
  return (
    <>
      <PageHeader title="Элсэлтийн хүсэлт" description="Утсаар, чатаар эсвэл биечлэн сонирхсон хүн." />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={360} />}>
          <NewLeadView />
        </Suspense>
      </Panel>
    </>
  );
}
