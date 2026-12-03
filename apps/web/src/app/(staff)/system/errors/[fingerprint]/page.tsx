import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { SystemTabs } from "@/components/system-tabs";
import { SystemErrorView } from "@/views/system-error";

export const metadata: Metadata = { title: "Алдаа | Систем" };

export default function ErrorPage({ params }: PageProps<"/system/errors/[fingerprint]">) {
  return (
    <>
      <PageHeader title="Алдааны дэлгэрэнгүй" actions={<SystemTabs active="errors" />} />
      <div className="rounded-xl border border-line bg-surface p-6">
        <Suspense fallback={<BodySkeleton height={480} />}>
          <Detail params={params} />
        </Suspense>
      </div>
    </>
  );
}

async function Detail({ params }: { params: PageProps<"/system/errors/[fingerprint]">["params"] }) {
  const { fingerprint } = await params;
  return <SystemErrorView fingerprint={fingerprint} />;
}
