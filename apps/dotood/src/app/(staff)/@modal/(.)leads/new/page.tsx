import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { NewLeadView } from "@/views/forms";

export default function Modal() {
  return (
    <RouteModal title="Элсэлтийн хүсэлт" description="Утсаар, чатаар эсвэл биечлэн сонирхсон хүн." size="md">
      <Suspense fallback={<BodySkeleton height={360} />}>
        <NewLeadView />
      </Suspense>
    </RouteModal>
  );
}
