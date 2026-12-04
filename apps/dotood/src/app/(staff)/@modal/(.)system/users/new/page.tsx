import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { NewAccessView } from "@/views/access";

export default function Modal({ searchParams }: PageProps<"/system/users/new">) {
  return (
    <RouteModal title="Эрх олгох" description="Багш, захирал, бусад ажилтныг Gmail-ээр нь системд нэвтрүүлнэ." size="md">
      <Suspense fallback={<BodySkeleton height={340} />}>
        <NewAccessView searchParams={searchParams} />
      </Suspense>
    </RouteModal>
  );
}
