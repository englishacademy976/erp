import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { TeacherDashboard } from "./dashboard";

export const metadata: Metadata = { title: "Багшийн самбар" };

/** 5. The teacher's home: today's lessons, and one class at a time with its homework, words and attendance. */
export default function TeacherPage({ searchParams }: PageProps<"/teacher">) {
  return (
    <Suspense fallback={<BodySkeleton height={640} />}>
      <Teacher searchParams={searchParams} />
    </Suspense>
  );
}

async function Teacher({ searchParams }: { searchParams: PageProps<"/teacher">["searchParams"] }) {
  await requireRole(["teacher"]);
  return <TeacherDashboard searchParams={searchParams} />;
}
