import { buttonClasses, Panel } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton } from "@/components/page-header";
import { HomeworkTable, NoHomework } from "@/components/teaching";
import { withRole } from "@/lib/auth";
import { getTeacherHomework } from "@/lib/data/teaching";

export const metadata: Metadata = { title: "Ангийн гэрийн даалгавар" };

export default function ClassHomeworkPage({ params }: PageProps<"/teacher/classes/[id]/homework">) {
  return (
    <Suspense fallback={<BodySkeleton height={420} />}>
      <ClassHomework params={params} />
    </Suspense>
  );
}

async function ClassHomework({ params }: { params: PageProps<"/teacher/classes/[id]/homework">["params"] }) {
  const { id } = await params;
  const [, homework] = await withRole(["teacher"], getTeacherHomework(id));
  return (
    <Panel title="Гэрийн даалгавар" description="Даалгавар дээр дарж сурагчдын хариуг шалгаж, оноо өгнө" bodyClassName="p-0">
      <HomeworkTable
        rows={homework}
        now={new Date().getTime()}
        empty={
          <NoHomework
            action={
              <Link href={`/teacher/homework/new?class=${id}`} className={buttonClasses()}>
                Даалгавар өгөх
              </Link>
            }
          />
        }
      />
    </Panel>
  );
}
