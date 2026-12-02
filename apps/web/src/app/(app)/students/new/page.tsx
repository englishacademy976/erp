import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { NewStudentView } from "@/views/student";

export const metadata: Metadata = { title: "Суралцагч бүртгэх" };

export default function NewStudentPage() {
  return (
    <>
      <PageHeader title="Суралцагч бүртгэх" description="Бүртгэсний дараа ангид элсүүлж, төлбөр бүртгэнэ." />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={520} />}>
          <NewStudentView />
        </Suspense>
      </Panel>
    </>
  );
}
