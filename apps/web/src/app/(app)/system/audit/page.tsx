import { formatDateTime, roleLabels } from "@eam/db";
import { Badge, buttonClasses, cn, EmptyState, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { SystemTabs } from "@/components/system-tabs";
import { requireRole } from "@/lib/auth";
import { getAuditTrail } from "@/lib/data/system";
import { param, type SearchParams } from "@/lib/data/util";
import { auditActionLabels, auditActionTones, auditEventLabels, auditTableLabels } from "@/lib/system-labels";

export const metadata: Metadata = { title: "Аудит | Систем" };

const TABLES = ["profiles", "payments", "expenses", "enrollments", "students", "teachers", "groups", "courses", "branches", "auth.sessions"];

export default function AuditPage({ searchParams }: PageProps<"/system/audit">) {
  return (
    <>
      <PageHeader
        title="Аудит"
        description="Хэн, хэзээ, юуг өөрчилсөн. Инженер зөвхөн талбарын нэрийг харна; утгыг захирал харна."
        actions={<SystemTabs active="audit" />}
      />
      <Suspense fallback={<Skeleton className="h-[560px] rounded-xl" />}>
        <Audit searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Audit({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const table = TABLES.includes(param(params, "table") ?? "") ? param(params, "table") : undefined;
  const before = Number(param(params, "before")) || undefined;
  const [, rows] = await Promise.all([requireRole(["engineer"]), getAuditTrail({ before, table })]);
  const link = (next: { table?: string | null; before?: number }) => {
    const qs = new URLSearchParams();
    const t = next.table === undefined ? table : next.table;
    if (t) qs.set("table", t);
    if (next.before) qs.set("before", String(next.before));
    return `/system/audit${qs.size ? `?${qs}` : ""}`;
  };
  const last = rows.at(-1);

  return (
    <Panel bodyClassName="p-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-3 text-[13px]">
        <Link href={link({ table: null })} className={cn(!table ? "font-semibold text-ink" : "text-ink-muted hover:text-ink")}>
          Бүгд
        </Link>
        {TABLES.map((t) => (
          <Link key={t} href={link({ table: t })} className={cn(table === t ? "font-semibold text-ink" : "text-ink-muted hover:text-ink")}>
            {auditTableLabels[t] ?? t}
          </Link>
        ))}
      </div>
      {rows.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Хэзээ</TH>
              <TH>Хэн</TH>
              <TH>Үйлдэл</TH>
              <TH>Хаана</TH>
              <TH>Талбарууд</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map((r) => (
              <TR key={r.id}>
                <TD className="tabular text-[13px] whitespace-nowrap">{formatDateTime(r.at)}</TD>
                <TD className="text-[13px]">
                  {r.actor_name ?? "Систем"}
                  {r.actor_role ? <span className="block text-xs text-ink-muted">{roleLabels[r.actor_role]}</span> : null}
                </TD>
                <TD>
                  <Badge tone={auditActionTones[r.action] ?? "neutral"}>{r.event ? (auditEventLabels[r.event] ?? r.event) : auditActionLabels[r.action]}</Badge>
                </TD>
                <TD className="text-[13px]">
                  {auditTableLabels[r.table_name] ?? r.table_name}
                  <span className="tabular block max-w-40 truncate text-xs text-ink-faint">{r.row_id}</span>
                </TD>
                <TD className="max-w-80 text-[13px] text-ink-muted">{r.fields.join(", ") || "—"}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Бичлэг алга" className="py-16" />
      )}
      {last && rows.length === 100 ? (
        <div className="border-t border-line px-5 py-3">
          <Link href={link({ before: last.id })} className={buttonClasses({ variant: "secondary", size: "sm" })}>
            Өмнөх бичлэгүүд
          </Link>
        </div>
      ) : null}
    </Panel>
  );
}
