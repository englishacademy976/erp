import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { param } from "@/lib/data/util";
import { PaymentView } from "@/views/payment";

export const metadata: Metadata = { title: "Төлбөр бүртгэх" };

export default function NewPaymentPage({ searchParams }: PageProps<"/finance/payments/new">) {
  return (
    <>
      <PageHeader title="Төлбөр бүртгэх" description="Суралцагчаа сонгоод аль ангийн төлбөр болохыг заана. Баримтын дугаар автоматаар олгогдоно." />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={320} />}>
          <Payment searchParams={searchParams} />
        </Suspense>
      </Panel>
    </>
  );
}

async function Payment({ searchParams }: { searchParams: PageProps<"/finance/payments/new">["searchParams"] }) {
  const params = await searchParams;
  return <PaymentView studentId={param(params, "student")} q={param(params, "q")} />;
}
