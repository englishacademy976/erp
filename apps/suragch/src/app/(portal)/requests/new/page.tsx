import { addDays, ubToday } from "@eam/db";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading, NotLinked, PageHeader } from "@/components/page";
import { getMe } from "@/lib/data";
import { STUDENT_REQUEST_KINDS, type RequestKind } from "@/lib/requests";
import { RequestForm } from "./request-form";

export const metadata: Metadata = { title: "Шинэ хүсэлт" };

export default function NewRequestPage({ searchParams }: PageProps<"/requests/new">) {
  return (
    <>
      <PageHeader title="Шинэ хүсэлт" description="Сургалтын албанд хүсэлт илгээх" back={{ href: "/requests", label: "Хүсэлтүүд" }} />
      <Suspense fallback={<Loading className="h-96" />}>
        <NewRequest searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewRequest({ searchParams }: { searchParams: PageProps<"/requests/new">["searchParams"] }) {
  const [{ me }, params] = await Promise.all([getMe(), searchParams]);
  if (!me) return <NotLinked />;
  const kind = (STUDENT_REQUEST_KINDS as readonly string[]).includes(String(params.kind)) ? (params.kind as RequestKind) : null;
  const today = ubToday();
  return (
    <div className="max-w-4xl">
      <RequestForm initialKind={kind} today={today} earliestLeave={addDays(today, -14)} />
    </div>
  );
}
