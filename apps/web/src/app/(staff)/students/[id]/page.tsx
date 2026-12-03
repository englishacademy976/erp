import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { StudentView } from "@/views/student";

export const metadata: Metadata = { title: "Суралцагч" };

export default function StudentPage({ params, searchParams }: PageProps<"/students/[id]">) {
  return (
    <>
      <Suspense fallback={<PageHeader title="Суралцагч" />}>
        <PaidNotice searchParams={searchParams} />
        <Student params={params} />
      </Suspense>
    </>
  );
}

async function Student({ params }: { params: PageProps<"/students/[id]">["params"] }) {
  const { id } = await params;
  return (
    <Suspense fallback={<BodySkeleton height={640} />}>
      <StudentView id={id} variant="page" />
    </Suspense>
  );
}

/** Confirmation after the payment form redirects here. */
async function PaidNotice({ searchParams }: { searchParams: PageProps<"/students/[id]">["searchParams"] }) {
  const params = await searchParams;
  if (params.paid !== "1") return null;
  return (
    <p role="status" className="mt-6 -mb-2 rounded-lg border border-positive/30 bg-positive-soft px-4 py-3 text-[13px] text-positive">
      Төлбөр бүртгэгдлээ. Баримт доорх төлбөрийн түүхэд харагдана.
    </p>
  );
}
