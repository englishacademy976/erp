import { Panel } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { param, type SearchParams } from "@/lib/data/util";
import { NewHomeworkView } from "@/views/homework";

export const metadata: Metadata = { title: "Даалгавар өгөх" };

export default function Page({ searchParams }: PageProps<"/teacher/homework/new">) {
  return (
    <>
      <PageHeader title="Даалгавар өгөх" description="Нэг даалгаврыг хэд хэдэн ангид зэрэг өгч болно." />
      <Panel className="max-w-3xl">
        <Suspense fallback={<BodySkeleton height={640} />}>
          <NewHomework searchParams={searchParams} />
        </Suspense>
      </Panel>
    </>
  );
}

async function NewHomework({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewHomeworkView classId={param(await searchParams, "class")} />;
}
