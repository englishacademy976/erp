import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { openDemo } from "@/lib/demo";
import { DeniedNotice, HomeHeader } from "@/views/home";
import { DirectorDashboard } from "./dashboard";

export const metadata: Metadata = { title: "Захирлын самбар" };

/** 2. The director's home: every key number of the academy on one screen. */
export default function DirectorPage({ searchParams }: PageProps<"/director">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Захирлын самбар" />
          <BodySkeleton height={720} />
        </>
      }
    >
      <Director searchParams={searchParams} />
    </Suspense>
  );
}

async function Director({ searchParams }: { searchParams: PageProps<"/director">["searchParams"] }) {
  await openDemo(await requireRole(["director"]));
  return (
    <>
      <HomeHeader title="Захирлын самбар" />
      <Suspense fallback={null}>
        <DeniedNotice searchParams={searchParams} />
      </Suspense>
      <DirectorDashboard searchParams={searchParams} />
    </>
  );
}
