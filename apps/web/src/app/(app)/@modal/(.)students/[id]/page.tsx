import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { StudentTitle, StudentView } from "@/views/student";

export default function StudentModal({ params }: PageProps<"/students/[id]">) {
  return (
    <Suspense
      fallback={
        <RouteModal title="Суралцагч" size="xl">
          <BodySkeleton height={560} />
        </RouteModal>
      }
    >
      <Student params={params} />
    </Suspense>
  );
}

async function Student({ params }: { params: PageProps<"/students/[id]">["params"] }) {
  const { id } = await params;
  return (
    <RouteModal
      title={
        <Suspense fallback="Суралцагч">
          <StudentTitle id={id} />
        </Suspense>
      }
      size="xl"
    >
      <Suspense fallback={<BodySkeleton height={560} />}>
        <StudentView id={id} variant="modal" />
      </Suspense>
    </RouteModal>
  );
}
