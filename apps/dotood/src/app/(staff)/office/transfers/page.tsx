import { formatDateTime, fullName } from "@eam/db";
import { EmptyState, linkClasses, Panel } from "@eam/ui";
import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { TransferTicket } from "@/components/transfer-ticket";
import { MANAGERS, withRole } from "@/lib/auth";
import { getTransferBoard } from "@/lib/data/transfers";
import { transferStudents } from "./actions";

export const metadata: Metadata = { title: "Шилжилт" };

/** The training office moves students from one class to another. */
export default function TransfersPage() {
  return (
    <>
      <PageHeader title="Шилжилт" description="Сурагчийг нэг ангиас нөгөөд шилжүүлнэ. Төлбөр нь хамт шилжинэ." />
      <Suspense fallback={<BodySkeleton height={640} />}>
        <Transfers />
      </Suspense>
    </>
  );
}

async function Transfers() {
  const [, { classes, recent }] = await withRole(MANAGERS, getTransferBoard());
  return (
    <div className="flex flex-col gap-6">
      {classes.length ? (
        <TransferTicket classes={classes} action={transferStudents} />
      ) : (
        <Panel>
          <EmptyState title="Анги алга" className="py-8">
            <Link href="/groups/new" className={linkClasses}>
              Анхны ангиа нээх
            </Link>
          </EmptyState>
        </Panel>
      )}
      {recent.length ? (
        <Panel title="Сүүлийн шилжилтүүд" bodyClassName="p-0">
          <ul className="divide-y divide-line border-t border-line">
            {recent.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-x-6 gap-y-1 px-6 py-3 text-[14px]">
                <span className="min-w-0 flex-1 basis-40 truncate font-semibold text-ink">{t.students ? fullName(t.students) : "Устгасан сурагч"}</span>
                <span className="flex items-center gap-2 text-ink">
                  {t.from?.code ?? "—"}
                  <ArrowRight aria-label="руу" className="size-4 text-ink-muted" />
                  {t.to?.code ?? "—"}
                </span>
                <span className="tabular text-[13px] text-ink-muted">{formatDateTime(t.moved_at)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
