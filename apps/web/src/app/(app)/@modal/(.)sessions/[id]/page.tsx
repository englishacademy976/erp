import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { SessionTitle, SessionView } from "@/views/session";

export default function SessionModal({ params }: PageProps<"/sessions/[id]">) {
  return (
    <Suspense
      fallback={
        <RouteModal title="Хичээл" size="lg">
          <BodySkeleton height={480} />
        </RouteModal>
      }
    >
      <Session params={params} />
    </Suspense>
  );
}

async function Session({ params }: { params: PageProps<"/sessions/[id]">["params"] }) {
  const { id } = await params;
  return (
    <RouteModal
      title={
        <Suspense fallback="Хичээл">
          <SessionTitle id={id} />
        </Suspense>
      }
      size="lg"
    >
      <Suspense fallback={<BodySkeleton height={480} />}>
        <SessionView id={id} variant="modal" />
      </Suspense>
    </RouteModal>
  );
}
