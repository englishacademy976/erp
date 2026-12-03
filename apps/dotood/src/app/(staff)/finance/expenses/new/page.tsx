import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { NewExpenseView } from "@/views/forms";

export const metadata: Metadata = { title: "Зардал бүртгэх" };

export default function Page() {
  return (
    <>
      <PageHeader title="Зардал бүртгэх" description="Түрээс, цалин, материал, бусад зардал." />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={320} />}>
          <NewExpenseView />
        </Suspense>
      </Panel>
    </>
  );
}
