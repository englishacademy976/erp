import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { SessionView } from "@/views/session";

export const metadata: Metadata = { title: "Хичээл, ирц" };

export default function SessionPage({ params }: PageProps<"/sessions/[id]">) {
  return (
    <Suspense fallback={<PageHeader title="Хичээл" />}>
      <Session params={params} />
    </Suspense>
  );
}

async function Session({ params }: { params: PageProps<"/sessions/[id]">["params"] }) {
  const { id } = await params;
  return (
    <Suspense fallback={<BodySkeleton height={600} />}>
      <SessionView id={id} variant="page" />
    </Suspense>
  );
}
