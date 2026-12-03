import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { EditStudentView, StudentTitle } from "@/views/student";

export default function EditStudentModal({ params }: PageProps<"/students/[id]/edit">) {
  return (
    <Suspense
      fallback={
        <RouteModal title="Суралцагч засах" size="lg">
          <BodySkeleton height={560} />
        </RouteModal>
      }
    >
      <Edit params={params} />
    </Suspense>
  );
}

async function Edit({ params }: { params: PageProps<"/students/[id]/edit">["params"] }) {
  const { id } = await params;
  return (
    <RouteModal
      title={
        <Suspense fallback="Суралцагч засах">
          <StudentTitle id={id} />
        </Suspense>
      }
      description="Мэдээлэл засах"
      size="lg"
    >
      <Suspense fallback={<BodySkeleton height={560} />}>
        <EditStudentView id={id} />
      </Suspense>
    </RouteModal>
  );
}
