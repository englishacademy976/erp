import { formatNumber } from "@eam/db";
import { Badge, EmptyState, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { SystemTabs } from "@/components/system-tabs";
import { requireRole } from "@/lib/auth";
import { getDatabaseHealth, getSystemOverview } from "@/lib/data/system";
import { formatBytes } from "@/lib/system-labels";

export const metadata: Metadata = { title: "Өгөгдлийн сан | Систем" };

export default function DatabasePage() {
  return (
    <>
      <PageHeader
        title="Өгөгдлийн сан"
        description="Хүснэгт бүрийн RLS, хэмжээ, хамгийн удаан query, migration-ууд."
        actions={<SystemTabs active="database" />}
      />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-xl" />}>
        <Database />
      </Suspense>
    </>
  );
}

async function Database() {
  const [, overview, { tables, slow, migrations }] = await Promise.all([requireRole(["engineer"]), getSystemOverview(), getDatabaseHealth()]);
  return (
    <div className="flex flex-col gap-6">
      <Panel title="Хүснэгтүүд" description={`Нийт ${formatBytes(overview.database_bytes)}`} bodyClassName="p-0">
        <Table>
          <THead>
            <TR>
              <TH>Хүснэгт</TH>
              <TH>RLS</TH>
              <TH className="text-right">Policy</TH>
              <TH className="text-right">Мөр (ойролцоо)</TH>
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
