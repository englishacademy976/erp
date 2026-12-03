import { formatDateTime } from "@eam/db";
import { Badge, buttonClasses, cn, EmptyState, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { SystemTabs } from "@/components/system-tabs";
import { requireRole } from "@/lib/auth";
import { getErrorGroups } from "@/lib/data/system";
import { param, type SearchParams } from "@/lib/data/util";
import { appLabels, errorKindLabels, errorKindTones } from "@/lib/system-labels";

export const metadata: Metadata = { title: "Алдаа | Систем" };

const PERIODS = [
  { days: 1, label: "24 цаг" },
  { days: 7, label: "7 хоног" },
  { days: 30, label: "30 хоног" },
  { days: 90, label: "90 хоног" },
];
const KINDS = ["render", "action", "route", "client", "database", "csp"];

export default function ErrorsPage({ searchParams }: PageProps<"/system/errors">) {
  return (
    <>
      <PageHeader title="Алдаа" description="Ижил алдааг нэгтгэж харуулна. Мөр дээр дарж хэнд, хэзээ гарсныг харна." actions={<SystemTabs active="errors" />} />
      <Suspense fallback={<Skeleton className="h-[560px] rounded-xl" />}>
        <Errors searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Errors({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const days = PERIODS.find((p) => String(p.days) === param(params, "days"))?.days ?? 7;
  const kind = KINDS.includes(param(params, "kind") ?? "") ? param(params, "kind") : undefined;
  const [, groups] = await Promise.all([requireRole(["engineer"]), getErrorGroups({ days, kind })]);
  const href = (next: { days?: number; kind?: string | null }) => {
    const qs = new URLSearchParams();
    qs.set("days", String(next.days ?? days));
    const k = next.kind === undefined ? kind : next.kind;
    if (k) qs.set("kind", k);
    return `/system/errors?${qs}`;
  };

  return (
    <Panel bodyClassName="p-0">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
        {PERIODS.map((p) => (
          <Link key={p.days} href={href({ days: p.days })} className={buttonClasses({ variant: p.days === days ? "primary" : "secondary", size: "sm" })}>
            {p.label}
          </Link>
        ))}
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <Link href={href({ kind: null })} className={cn("text-[13px]", !kind ? "font-semibold text-ink" : "text-ink-muted hover:text-ink")}>
          CSP-ээс бусад
        </Link>
        {KINDS.map((k) => (
          <Link key={k} href={href({ kind: k })} className={cn("text-[13px]", kind === k ? "font-semibold text-ink" : "text-ink-muted hover:text-ink")}>
            {errorKindLabels[k]}
          </Link>
        ))}
      </div>
      {groups.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Алдаа</TH>
              <TH>Төрөл</TH>
              <TH className="text-right">Удаа</TH>
              <TH className="text-right">Хэрэглэгч</TH>
              <TH>Анх</TH>
              <TH>Сүүлд</TH>
            </TR>
          </THead>
          <TBody>
            {groups.map((g) => (
              <TR key={g.fingerprint}>
                <TD className="max-w-0 min-w-64">
                  <Link href={`/system/errors/${g.fingerprint}`} className="block truncate font-medium hover:underline">
                    {g.message}
                  </Link>
                  <span className="block truncate text-xs text-ink-muted">
                    {appLabels[g.app ?? ""]} {g.route ?? ""}
                  </span>
                </TD>
                <TD>
                  <Badge tone={errorKindTones[g.kind ?? ""] ?? "neutral"}>{errorKindLabels[g.kind ?? ""] ?? g.kind}</Badge>
                </TD>
                <TD className="tabular text-right">{g.occurrences}</TD>
                <TD className="tabular text-right">{g.users}</TD>
                <TD className="tabular text-[13px] text-ink-muted">{formatDateTime(g.first_seen)}</TD>
                <TD className="tabular text-[13px]">{formatDateTime(g.last_seen)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Энэ хугацаанд алдаа гараагүй" className="py-16" />
      )}
    </Panel>
  );
}
