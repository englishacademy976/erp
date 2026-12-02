import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { EditStudentView, StudentTitle } from "@/views/student";

export const metadata: Metadata = { title: "Суралцагч засах" };

export default function EditStudentPage({ params }: PageProps<"/students/[id]/edit">) {
  return (
    <Suspense fallback={<PageHeader title="Суралцагч засах" />}>
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: PageProps<"/students/[id]/edit">["params"] }) {
  const { id } = await params;
  return (
    <>
      <PageHeader title={<StudentTitle id={id} />} description="Мэдээлэл засах" />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={600} />}>
          <EditStudentView id={id} />
        </Suspense>
      </Panel>
    </>
  );
}
