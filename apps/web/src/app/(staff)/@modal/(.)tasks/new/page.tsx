import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { NewTaskView } from "@/views/forms";

export default function Modal() {
  return (
    <RouteModal title="Даалгавар нэмэх" description="Хянах самбарын жагсаалт болон хуанлид харагдана." size="md">
      <Suspense fallback={<BodySkeleton height={220} />}>
        <NewTaskView />
      </Suspense>
    </RouteModal>
  );
}
