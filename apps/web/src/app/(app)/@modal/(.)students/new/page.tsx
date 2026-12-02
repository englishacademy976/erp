import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { NewStudentView } from "@/views/student";

export default function NewStudentModal() {
  return (
    <RouteModal title="Суралцагч бүртгэх" description="Бүртгэсний дараа ангид элсүүлж, төлбөр бүртгэнэ." size="lg">
      <Suspense fallback={<BodySkeleton height={520} />}>
        <NewStudentView />
      </Suspense>
    </RouteModal>
  );
}
