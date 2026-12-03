import { Suspense } from "react";
import { RouteModal } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { param, type SearchParams } from "@/lib/data/util";
import { NewHomeworkView } from "@/views/homework";

export default function Modal({ searchParams }: PageProps<"/teacher/homework/new">) {
  return (
    <RouteModal title="Даалгавар өгөх" description="Нэг даалгаврыг хэд хэдэн ангид зэрэг өгч болно." size="lg">
      <Suspense fallback={<BodySkeleton height={640} />}>
        <NewHomework searchParams={searchParams} />
      </Suspense>
    </RouteModal>
  );
}

async function NewHomework({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <NewHomeworkView classId={param(await searchParams, "class")} />;
}
