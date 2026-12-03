import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { HomeHeader } from "@/views/home";
import { TeacherDashboard } from "./dashboard";

export const metadata: Metadata = { title: "Багшийн самбар" };

/** 5. The teacher's home: their hours, pay so far, lessons and classes. */
export default function TeacherPage({ searchParams }: PageProps<"/teacher">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Багшийн самбар" />
          <BodySkeleton height={640} />
        </>
      }
    >
      <Teacher searchParams={searchParams} />
    </Suspense>
  );
}

async function Teacher({ searchParams }: { searchParams: PageProps<"/teacher">["searchParams"] }) {
  await requireRole(["teacher"]);
  return (
    <>
      <HomeHeader title="Багшийн самбар" />
      <TeacherDashboard searchParams={searchParams} />
    </>
  );
}
