import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { AccessTrend, Checklist, ErrorTrend, Figures, LastVisits, RecentChanges, RecentErrors, TeacherAccess } from "./dashboard";

export const metadata: Metadata = { title: "Хянах самбар | Систем" };

/** 1. The engineer's home: is the system well, who can sign in, and what changed. */
export default function SystemPage() {
  return (
    <>
      <PageHeader title="Хянах самбар" description="Систем хэвийн эсэх, хэн нэвтэрч чадах, юу өөрчлөгдсөн." />
      <div className="flex flex-col gap-6">
        <Suspense fallback={<BodySkeleton height={128} />}>
          <Figures />
        </Suspense>
        <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
          <Suspense fallback={<BodySkeleton height={344} />}>
            <LastVisits />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={344} />}>
            <ErrorTrend />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={344} />}>
            <AccessTrend />
          </Suspense>
        </div>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <Suspense fallback={<BodySkeleton height={520} />}>
              <TeacherAccess />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={320} />}>
              <RecentErrors />
            </Suspense>
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <Suspense fallback={<BodySkeleton height={480} />}>
              <RecentChanges />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={220} />}>
              <Checklist />
            </Suspense>
          </div>
        </div>
      </div>
    </>
  );
}
