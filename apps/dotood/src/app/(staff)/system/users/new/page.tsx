import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { NewAccessView } from "@/views/access";

export const metadata: Metadata = { title: "Эрх олгох | Систем" };

export default function Page({ searchParams }: PageProps<"/system/users/new">) {
  return (
    <>
      <PageHeader title="Эрх олгох" description="Багш, захирал, бусад ажилтныг Gmail-ээр нь системд нэвтрүүлнэ." />
      <Panel className="max-w-xl">
        <Suspense fallback={<BodySkeleton height={340} />}>
          <NewAccessView searchParams={searchParams} />
        </Suspense>
      </Panel>
    </>
  );
}
