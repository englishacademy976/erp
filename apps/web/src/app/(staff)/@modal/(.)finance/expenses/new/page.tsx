import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { NewExpenseView } from "@/views/forms";

export default function Modal() {
  return (
    <RouteModal title="Зардал бүртгэх" description="Түрээс, цалин, материал, бусад зардал." size="md">
      <Suspense fallback={<BodySkeleton height={320} />}>
        <NewExpenseView />
      </Suspense>
    </RouteModal>
  );
}
