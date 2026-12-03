import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { MANAGERS, requireRole } from "@/lib/auth";
import { HomeHeader } from "@/views/home";
import { OfficeDashboard } from "./dashboard";

export const metadata: Metadata = { title: "Сургалтын алба" };

/** 3. The training office's home (admins and managers; the director may look in too). */
export default function OfficePage({ searchParams }: PageProps<"/office">) {
  return (
    <Suspense
      fallback={
        <>
          <PageHeader title="Сургалтын алба" />
          <BodySkeleton height={640} />
        </>
      }
    >
      <Office searchParams={searchParams} />
    </Suspense>
  );
}

async function Office({ searchParams }: { searchParams: PageProps<"/office">["searchParams"] }) {
  await requireRole(MANAGERS);
  return (
    <>
      <HomeHeader title="Сургалтын алба" />
      <OfficeDashboard searchParams={searchParams} />
    </>
  );
}
