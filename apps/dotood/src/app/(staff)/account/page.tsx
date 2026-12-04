import { roleLabels } from "@eam/db";
import { Panel, Skeleton } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireAccount } from "@/lib/auth";

export const metadata: Metadata = { title: "Миний бүртгэл" };

export default function AccountPage() {
  return (
    <>
      <PageHeader title="Миний бүртгэл" />
      <Suspense fallback={<Skeleton className="h-36 max-w-xl rounded-[10px]" />}>
        <Account />
      </Suspense>
    </>
  );
}

async function Account() {
  const user = await requireAccount();
  return (
    <Panel className="max-w-xl">
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-ink-muted">Нэр</dt>
        <dd>{user.fullName}</dd>
        <dt className="text-ink-muted">Gmail</dt>
        <dd>{user.email}</dd>
        <dt className="text-ink-muted">Эрх</dt>
        <dd>{roleLabels[user.role]}</dd>
      </dl>
    </Panel>
  );
}
