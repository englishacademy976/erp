import { cn } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { Core, Errors, Log, TeacherAccess, Vitals } from "./dashboard";

export const metadata: Metadata = { title: "Хянах самбар | Систем" };

/** 1. The engineer's home, after the client's JARVIS reference: the state of the system at the centre, its instruments around it. */
export default function SystemPage() {
  return (
    <>
      <h1 className="sr-only">Хянах самбар</h1>
      <div className={cn("grid gap-5 pt-5 md:grid-cols-2 md:pt-0", "xl:grid-cols-[300px_minmax(0,1fr)_300px] 2xl:grid-cols-[360px_minmax(0,1fr)_360px]")}>
        <div className="max-xl:order-first md:col-span-2 xl:order-2 xl:col-span-1">
          <div className="xl:sticky xl:top-6 xl:px-6">
            <Suspense fallback={<BodySkeleton height={640} />}>
              <Core />
            </Suspense>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-5 xl:order-1">
          <Suspense fallback={<BodySkeleton height={420} />}>
            <Vitals />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={400} />}>
            <Log />
          </Suspense>
        </div>
        <div className="flex min-w-0 flex-col gap-5 xl:order-3">
          <Suspense fallback={<BodySkeleton height={380} />}>
            <Errors />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={360} />}>
            <TeacherAccess />
          </Suspense>
        </div>
      </div>
    </>
  );
}
