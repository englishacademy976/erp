import { formatDateTime, formatNumber } from "@eam/db";
import { Badge, EmptyState, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import { CheckCircle2, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ColumnChart } from "@/components/charts/lazy";
import { SERIES_COLORS } from "@/components/charts/format";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { SystemTabs } from "@/components/system-tabs";
import { requireRole } from "@/lib/auth";
import { getAuditTrail, getErrorGroups, getErrorTimeline, getSystemOverview } from "@/lib/data/system";
import { appLabels, auditActionLabels, auditEventLabels, auditTableLabels, errorKindLabels, errorKindTones, formatBytes } from "@/lib/system-labels";

export const metadata: Metadata = { title: "Систем" };

const ENGINEER = ["engineer"] as const;

/** The engineer's technical console: health at a glance, recent errors and changes, and the security checklist. */
export default function SystemPage() {
  return (
    <>
      <PageHeader title="Систем" description="Техникийн хяналт: алдаа, аюулгүй байдал, өгөгдлийн сан." actions={<SystemTabs active="overview" />} />
      <div className="flex flex-col gap-6">
        <Suspense fallback={<BodySkeleton height={170} />}>
          <Tiles />
        </Suspense>
        <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <Suspense fallback={<BodySkeleton height={340} />}>
            <Timeline />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={340} />}>
            <Checklist />
          </Suspense>
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <Suspense fallback={<BodySkeleton height={320} />}>
            <RecentErrors />
          </Suspense>
          <Suspense fallback={<BodySkeleton height={320} />}>
            <RecentChanges />
          </Suspense>
        </div>
      </div>
    </>
  );
}

async function Tiles() {
  const [, o] = await Promise.all([requireRole(ENGINEER), getSystemOverview()]);
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        title="Алдаа, 24 цаг"
        value={formatNumber(o.errors_24h)}
        note={`${o.error_groups_24h} төрөл, ${o.affected_users_24h} хэрэглэгчид нөлөөлсөн`}
        href="/system/errors"
        tone={o.errors_24h > 0 ? "negative" : undefined}
      />
      <StatCard title="Алдаа, 7 хоног" value={formatNumber(o.errors_7d)} note={`CSP зөрчил 24 цагт: ${o.csp_reports_24h}`} href="/system/errors?days=7" />
      <StatCard
        title="Идэвхтэй данс"
        value={`${o.accounts_active}/${o.accounts_total}`}
        note={`Өнөөдөр ${o.signins_24h} нэвтэрсэн, ${o.banned_accounts} хаалттай`}
        href="/system/users"
      />
      <StatCard title="Өгөгдлийн сан" value={formatBytes(o.database_bytes)} note={`${o.audit_events_24h} өөрчлөлт 24 цагт`} href="/system/database" />
    </div>
  );
}

async function Timeline() {
  const [, days] = await Promise.all([requireRole(ENGINEER), getErrorTimeline(14)]);
  return (
    <Panel title="Өдөр бүрийн алдаа" description="Сүүлийн 14 хоног (CSP тайланг оруулаагүй)">
      <ColumnChart
        data={days}
        xKey="day"
        xFormat="week"
        height={240}
        series={[
          { key: "errors", label: "Алдаа", color: SERIES_COLORS[1] },
          { key: "users", label: "Нөлөөлсөн хэрэглэгч", color: SERIES_COLORS[0] },
        ]}
      />
    </Panel>
  );
}

async function Checklist() {
  const [, o] = await Promise.all([requireRole(ENGINEER), getSystemOverview()]);
  const items = [
    {
      ok: o.tables_without_rls === 0,
      label: "Бүх хүснэгтэд RLS асаалттай",
      detail: o.tables_without_rls ? `${o.tables_without_rls} хүснэгтэд унтраалттай` : null,
    },
    {
      ok: o.demo_logins_active === 0,
      label: "Demo нэвтрэлт хаалттай",
      detail: o.demo_logins_active ? `${o.demo_logins_active} demo данс нээлттэй: pnpm db:demo-logins off` : null,
    },
    {
      ok: o.temporary_passwords === 0,
      label: "Түр нууц үгтэй данс алга",
      detail: o.temporary_passwords ? `${o.temporary_passwords} данс нууц үгээ солиогүй` : null,
    },
    { ok: o.errors_24h === 0, label: "Сүүлийн 24 цагт алдаагүй", detail: o.errors_24h ? `${o.errors_24h} алдаа, ${o.error_groups_24h} төрөл` : null },
    { ok: o.csp_reports_24h === 0, label: "CSP зөрчилгүй", detail: o.csp_reports_24h ? `${o.csp_reports_24h} тайлан` : null },
  ];
  return (
    <Panel title="Аюулгүй байдлын шалгалт">
      <ul className="flex flex-col gap-3">
        {items.map((item) => (
          <li key={item.label} className="flex items-start gap-3">
            {item.ok ? (
              <CheckCircle2 aria-label="Хэвийн" className="mt-0.5 size-5 shrink-0 text-positive" />
            ) : (
              <TriangleAlert aria-label="Анхаарах" className="mt-0.5 size-5 shrink-0 text-warning" />
            )}
            <span>
              <span className="block text-[15px] text-ink">{item.label}</span>
              {item.detail ? <span className="block text-[13px] text-ink-muted">{item.detail}</span> : null}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

async function RecentErrors() {
  const [, groups] = await Promise.all([requireRole(ENGINEER), getErrorGroups({ days: 7, limit: 6 })]);
  return (
    <Panel
      title="Сүүлийн алдаанууд"
      bodyClassName="p-0"
      actions={
        <Link href="/system/errors" className="text-[15px] font-medium text-accent hover:text-accent-strong">
          Бүгд
        </Link>
      }
    >
      {groups.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Алдаа</TH>
              <TH className="text-right">Тоо</TH>
              <TH className="text-right">Хэрэглэгч</TH>
            </TR>
          </THead>
          <TBody>
            {groups.map((g) => (
              <TR key={g.fingerprint}>
                <TD className="max-w-0">
                  <Link href={`/system/errors/${g.fingerprint}`} className="block truncate font-medium hover:underline">
                    {g.message}
                  </Link>
                  <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-muted">
                    <Badge tone={errorKindTones[g.kind ?? ""] ?? "neutral"}>{errorKindLabels[g.kind ?? ""] ?? g.kind}</Badge>
                    {appLabels[g.app ?? ""]} {g.route} · {formatDateTime(g.last_seen)}
                  </span>
                </TD>
                <TD className="tabular text-right">{g.occurrences}</TD>
                <TD className="tabular text-right">{g.users}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Сүүлийн 7 хоногт алдаа гараагүй" className="py-10" />
      )}
    </Panel>
  );
}

async function RecentChanges() {
  const [, rows] = await Promise.all([requireRole(ENGINEER), getAuditTrail({})]);
  return (
    <Panel
      title="Сүүлийн өөрчлөлтүүд"
      bodyClassName="p-0"
      actions={
        <Link href="/system/audit" className="text-[15px] font-medium text-accent hover:text-accent-strong">
          Бүгд
        </Link>
      }
    >
      <ul className="divide-y divide-line border-t border-line">
        {rows.slice(0, 8).map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 px-6 py-3 text-[14px]">
            <span className="min-w-0">
              <span className="block truncate text-ink">
                {r.actor_name ?? "Систем"} · {r.event ? (auditEventLabels[r.event] ?? r.event) : auditActionLabels[r.action]}{" "}
                {auditTableLabels[r.table_name] ?? r.table_name}
              </span>
              <span className="block truncate text-xs text-ink-muted">{r.fields.join(", ") || "—"}</span>
            </span>
            <span className="tabular shrink-0 text-xs text-ink-muted">{formatDateTime(r.at)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
