import { EmptyState, Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ClassCard } from "@/components/class-card";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getTeacherClasses } from "@/lib/data/teaching";

export const metadata: Metadata = { title: "Миний ангиуд" };

export default function ClassesPage() {
  return (
    <>
      <PageHeader title="Миний ангиуд" description="Анги, хуваарийг сургалтын алба тохируулна." />
      <Suspense fallback={<BodySkeleton height={560} />}>
        <Classes />
      </Suspense>
    </>
  );
}

async function Classes() {
  const [, classes] = await withRole(["teacher"], getTeacherClasses());
  if (!classes.length) {
    return (
      <Panel>
        <EmptyState title="Танд анги хуваарилаагүй байна">Сургалтын алба анги хуваарилмагц энд гарна.</EmptyState>
      </Panel>
    );
  }
  const now = new Date().getTime();
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-5">
      {classes.map((c) => (
        <ClassCard key={c.id} c={c} now={now} />
      ))}
    </ul>
  );
}
