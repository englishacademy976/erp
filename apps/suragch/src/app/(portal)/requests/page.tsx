import { formatDate, formatDayMonth, requestStatusLabels, requestStatusTones } from "@eam/db";
import { Badge, buttonClasses, cn, focusRingInset } from "@eam/ui";
import { CircleCheck, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cardClasses } from "@/components/card";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { getMe, getRequests, type StudentRequest } from "@/lib/data";
import { REQUEST_KINDS, STUDENT_REQUEST_KINDS } from "@/lib/requests";
import { cancelRequest } from "./actions";

export const metadata: Metadata = { title: "Хүсэлт" };

export default function RequestsPage({ searchParams }: PageProps<"/requests">) {
  return (
    <>
      <PageHeader
        title="Хүсэлт"
        description="Сургалтын албанд илгээсэн хүсэлт, хариу"
        actions={
          <Link href="/requests/new" className={buttonClasses({ className: "h-11 px-5" })}>
            <Plus aria-hidden />
            Шинэ хүсэлт
          </Link>
        }
      />
      <Suspense fallback={<Loading className="h-96" />}>
        <Requests searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Requests({ searchParams }: { searchParams: PageProps<"/requests">["searchParams"] }) {
  const [{ me }, requests, params] = await Promise.all([getMe(), getRequests(), searchParams]);
  if (!me) return <NotLinked />;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">
      <div className="flex min-w-0 flex-col gap-4">
        {params.sent ? (
          <p role="status" className="flex items-center gap-2 rounded-[20px] bg-accent-soft px-5 py-4 text-[14px] font-medium text-accent-ink">
            <CircleCheck className="size-5" aria-hidden />
            Хүсэлт илгээгдлээ. Сургалтын алба хариу өгөхөд энд харагдана.
          </p>
        ) : null}
        {requests.length ? (
          <ul className="flex flex-col gap-3">
            {requests.map((r) => (
              <RequestCard key={r.id} request={r} />
            ))}
          </ul>
        ) : (
          <Card>
            <p className="text-[15px] font-semibold text-ink">Хүсэлт алга</p>
            <p className="mt-1 text-[14px] text-ink-muted">Чөлөө авах, нөхөх хичээл, анги солих зэрэг хүсэлтээ эндээс сургалтын албанд илгээнэ.</p>
          </Card>
        )}
      </div>
      <Card title="Хурдан хүсэлт">
        <ul className="-mx-2 flex flex-col">
          {STUDENT_REQUEST_KINDS.map((k) => {
            const { icon: Icon, title } = REQUEST_KINDS[k];
            return (
              <li key={k}>
                <Link
                  href={`/requests/new?kind=${k}`}
                  className={cn("flex items-center gap-3 rounded-[20px] px-2 py-2 text-[15px] font-medium text-ink hover:bg-accent-soft", focusRingInset)}
                >
                  <span className="grid size-11 place-items-center rounded-[16px] bg-accent-mid text-accent-ink">
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  {title}
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function dates(r: StudentRequest) {
  if (!r.date_from) return null;
  if (!r.date_to || r.date_to === r.date_from) return formatDayMonth(r.date_from);
  return `${formatDayMonth(r.date_from)} – ${formatDayMonth(r.date_to)}`;
}

function RequestCard({ request: r }: { request: StudentRequest }) {
  const { icon: Icon, title } = REQUEST_KINDS[r.kind];
  const when = dates(r);
  return (
    <li className={cardClasses}>
      <div className="flex items-start gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-[18px] bg-accent-mid text-accent-ink">
          <Icon className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[15px] font-semibold text-ink">{title}</p>
            <Badge tone={requestStatusTones[r.status]}>{requestStatusLabels[r.status]}</Badge>
          </div>
          <p className="mt-0.5 text-[13px] text-ink-muted">
            {when ? `${when}. ` : ""}Илгээсэн {formatDate(r.created_at)}
          </p>
          <p className="mt-3 text-[14px] leading-relaxed whitespace-pre-wrap text-ink">{r.details}</p>
          {r.response ? (
            <div className="mt-4 rounded-[20px] bg-accent-soft px-5 py-4">
              <p className="text-[12px] font-medium text-ink-muted">Сургалтын албаны хариу{r.handled_at ? `, ${formatDate(r.handled_at)}` : ""}</p>
              <p className="mt-1 text-[14px] whitespace-pre-wrap text-ink">{r.response}</p>
            </div>
          ) : null}
          {r.status === "pending" ? (
            <form action={cancelRequest} className="mt-3">
              <input type="hidden" name="id" value={r.id} />
              <button type="submit" className={buttonClasses({ variant: "ghost", size: "sm", className: "-ml-3" })}>
                Хүсэлтээ цуцлах
              </button>
            </form>
          ) : null}
        </div>
      </div>
    </li>
  );
}
