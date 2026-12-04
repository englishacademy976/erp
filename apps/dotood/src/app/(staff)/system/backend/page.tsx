import { formatNumber } from "@eam/db";
import { Badge, EmptyState, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getDatabaseHealth } from "@/lib/data/system";
import { formatBytes } from "@/lib/system-labels";
import { Constellation, Contents, Growth, PlanVerdict, Server } from "./dashboard";

export const metadata: Metadata = { title: "Backend | Систем" };

/** What stands behind the two sites: the database, its server, and whether the Supabase plan still suffices. */
export default function BackendPage() {
  return (
    <>
      <PageHeader title="Backend" description="Өгөгдлийн сан, сервер, Supabase багц. Бүгд өөрөө шинэчлэгдэнэ." />
      <div className="flex flex-col gap-5">
        <Suspense fallback={<BodySkeleton height={240} />}>
          <PlanVerdict />
        </Suspense>
        <Suspense fallback={<BodySkeleton height={640} />}>
          <Constellation />
        </Suspense>
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
          <Suspense fallback={<BodySkeleton height={460} />}>
            <Contents />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={460} />}>
            <Server />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={460} />}>
            <Growth />
          </Suspense>
        </div>
        <Suspense fallback={<BodySkeleton height={640} />}>
          <Database />
        </Suspense>
      </div>
    </>
  );
}

async function Database() {
  const [, { tables, slow, migrations }] = await withRole(["engineer"], getDatabaseHealth());
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Хүснэгтүүд" bodyClassName="p-0">
        <Table>
          <THead>
            <TR>
              <TH>Хүснэгт</TH>
              <TH>RLS</TH>
              <TH className="text-right">Policy</TH>
              <TH className="text-right">Мөр</TH>
              <TH className="text-right">Хэмжээ</TH>
            </TR>
          </THead>
          <TBody>
            {tables.map((t) => (
              <TR key={t.table_name}>
                <TD className="font-medium">{t.table_name}</TD>
                <TD>{t.rls_enabled ? <Badge tone="green">Асаалттай</Badge> : <Badge tone="red">Унтраалттай</Badge>}</TD>
                <TD className="tabular text-right">{t.policies}</TD>
                <TD className="tabular text-right">{formatNumber(t.estimated_rows)}</TD>
                <TD className="tabular text-right">{formatBytes(t.total_bytes)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel title="Хамгийн удаан query" description="Дундаж хугацаагаар (pg_stat_statements)" bodyClassName="p-0">
          {slow.length ? (
            <Table>
              <THead>
                <TR>
                  <TH>Query</TH>
                  <TH className="text-right">Дуудсан</TH>
                  <TH className="text-right">Дундаж, мс</TH>
                </TR>
              </THead>
              <TBody>
                {slow.map((q, i) => (
                  <TR key={i}>
                    <TD className="max-w-0">
                      <code className="block truncate text-xs" title={q.query}>
                        {q.query}
                      </code>
                    </TD>
                    <TD className="tabular text-right">{formatNumber(q.calls)}</TD>
                    <TD className="tabular text-right">{formatNumber(q.mean_ms, 1)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState title="pg_stat_statements идэвхгүй эсвэл мэдээлэл алга" className="py-10" />
          )}
        </Panel>
        <Panel title="Migration-ууд" bodyClassName="p-0">
          <ul className="max-h-[420px] divide-y divide-line overflow-y-auto border-t border-line">
            {migrations.map((m) => (
              <li key={m.version} className="px-6 py-2.5 text-[13px]">
                <span className="tabular text-ink-muted">{m.version}</span> <span className="text-ink">{m.name}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
