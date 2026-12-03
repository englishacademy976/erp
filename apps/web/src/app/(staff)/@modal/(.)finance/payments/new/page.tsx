import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { param } from "@/lib/data/util";
import { PaymentView } from "@/views/payment";

export default function NewPaymentModal({ searchParams }: PageProps<"/finance/payments/new">) {
  return (
    <RouteModal title="Төлбөр бүртгэх" description="Баримтын дугаар автоматаар олгогдоно." size="md">
      <Suspense fallback={<BodySkeleton height={300} />}>
        <Payment searchParams={searchParams} />
      </Suspense>
    </RouteModal>
  );
}

async function Payment({ searchParams }: { searchParams: PageProps<"/finance/payments/new">["searchParams"] }) {
  const params = await searchParams;
  return <PaymentView studentId={param(params, "student")} q={param(params, "q")} />;
}
