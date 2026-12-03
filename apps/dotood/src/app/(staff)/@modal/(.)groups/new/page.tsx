import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { NewGroupView } from "@/views/forms";

export default function Modal() {
  return (
    <RouteModal title="Анги нээх" description="Хадгалахад ангийн бүх хичээл хуанлид автоматаар үүснэ." size="lg">
      <Suspense fallback={<BodySkeleton height={560} />}>
        <NewGroupView />
      </Suspense>
    </RouteModal>
  );
}
