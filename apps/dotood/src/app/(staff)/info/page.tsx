import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { HomeHeader } from "@/views/home";
import { InfoDashboard } from "./dashboard";

export const metadata: Metadata = { title: "Мэдээллийн ажилтан" };

/** 4. The information officer's home: reception and admissions (leads, registering students, the timetable). */
export default function InfoPage({ searchParams }: PageProps<"/info">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Хүлээн авах, элсэлт" />
          <BodySkeleton height={640} />
        </>
      }
    >
      <Info searchParams={searchParams} />
    </Suspense>
  );
}

async function Info({ searchParams }: { searchParams: PageProps<"/info">["searchParams"] }) {
  await requireRole(["info"]);
  return (
    <>
      <HomeHeader title="Хүлээн авах, элсэлт" />
      <InfoDashboard searchParams={searchParams} />
    </>
  );
}
