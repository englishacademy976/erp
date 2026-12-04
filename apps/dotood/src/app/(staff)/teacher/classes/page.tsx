import { buttonClasses, EmptyState, Panel } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClassCard } from "@/components/class-card";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getTeacherClasses } from "@/lib/data/teaching";

export const metadata: Metadata = { title: "Миний ангиуд" };

export default function ClassesPage() {
  return (
    <>
      <PageHeader
        title="Миний ангиуд"
        description="Анги дээр дарж сурагчид, даалгавар, хуваарийг нь нээнэ."
        actions={
          <Link href="/groups/new" className={buttonClasses()}>
            Анги нээх
          </Link>
        }
      />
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
        <EmptyState title="Анги алга">«Анги нээх» дарж нэр, өдөр, цагаа оруулна. Сургалтын албаны танд өгсөн анги ч энд гарна.</EmptyState>
      </Panel>
    );
  }
  const now = new Date().getTime();
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-5">
      {classes.map((c, i) => (
        <ClassCard key={c.id} c={c} index={i} now={now} />
      ))}
    </ul>
  );
}
