import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { SystemErrorView } from "@/views/system-error";

/** The error detail as a dialog over the error list; a refresh or a shared link shows the full page instead. */
export default function ErrorModal({ params }: PageProps<"/system/errors/[fingerprint]">) {
  return (
    <RouteModal title="Алдааны дэлгэрэнгүй" size="xl">
      <Suspense fallback={<BodySkeleton height={420} />}>
        <Detail params={params} />
      </Suspense>
    </RouteModal>
  );
}

async function Detail({ params }: { params: PageProps<"/system/errors/[fingerprint]">["params"] }) {
  const { fingerprint } = await params;
  return <SystemErrorView fingerprint={fingerprint} />;
}
