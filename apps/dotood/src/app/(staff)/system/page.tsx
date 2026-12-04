import { formatDateTime, formatDayMonth, formatNumber, type Tone } from "@eam/db";
import { Badge, buttonClasses, cn, EmptyState, focusRing, linkClasses, Panel } from "@eam/ui";
import { Check, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getAccounts, getAuditTrail, getErrorGroups, getErrorTimeline, getSystemOverview } from "@/lib/data/system";
import { initials } from "@/lib/initials";
import { appLabels, auditActionLabels, auditEventLabels, auditTableLabels, errorKindLabels, errorKindTones, formatBytes } from "@/lib/system-labels";

export const metadata: Metadata = { title: "Тойм | Систем" };

const ENGINEER = ["engineer"] as const;
/** The first day errors were recorded: earlier days say "no record", not "no errors". */
const FIRST_DAY = "2026-12-03";

/** The engineer's home: is the system well, which teachers can sign in, and what changed. */
export default function SystemPage() {
  return (
    <>
      <PageHeader title="Тойм" />
      <div className="flex flex-col gap-6">
        <Suspense fallback={<BodySkeleton height={360} />}>
          <Health />
        </Suspense>
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <Suspense fallback={<BodySkeleton height={440} />}>
              <TeacherAccess />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={320} />}>
              <RecentErrors />
            </Suspense>
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <Suspense fallback={<BodySkeleton height={240} />}>
              <Checklist />
            </Suspense>
            <Suspense fallback={<BodySkeleton height={480} />}>
              <RecentChanges />
            </Suspense>
          </div>
        </div>
      </div>
    </>
  );
}

async function Health() {
  const [, [o, days]] = await withRole(ENGINEER, Promise.all([getSystemOverview(), getErrorTimeline(30)]));
  const well = o.errors_24h === 0;
  const figures = [
    { label: "Идэвхтэй данс", value: `${o.accounts_active}`, note: `нийт ${o.accounts_total}`, href: "/system/users" },
    { label: "Өнөөдөр нэвтэрсэн", value: formatNumber(o.signins_24h), note: `${o.banned_accounts} данс хаалттай`, href: "/system/users" },
    { label: "Өөрчлөлт, 24 цаг", value: formatNumber(o.audit_events_24h), note: "бүртгэлд үлдсэн", href: "/system/audit" },
    { label: "Өгөгдлийн сан", value: formatBytes(o.database_bytes), note: "нийт хэмжээ", href: "/system/database" },
  ];
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="px-6 pt-7 pb-6 sm:px-8 sm:pt-8">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
          <div className="max-w-2xl">
            <h2 className="text-[28px] leading-[1.15] font-bold tracking-[-0.03em] text-balance text-ink sm:text-[38px]">
              {well ? "Систем хэвийн ажиллаж байна" : `Сүүлийн 24 цагт ${o.errors_24h} алдаа гарлаа`}
            </h2>
            <p className="mt-2 text-[15px] text-ink-muted">
              {well
                ? `Сүүлийн 24 цагт алдаа гараагүй, 7 хоногт ${o.errors_7d}.`
                : `${o.error_groups_24h} төрөл, ${o.affected_users_24h} хэрэглэгчид нөлөөлсөн.`}
            </p>
          </div>
          <Link href="/system/errors" className={buttonClasses({ variant: well ? "secondary" : "primary" })}>
            Алдаануудыг харах
          </Link>
        </div>
        <ErrorStrip days={days} />
      </div>
      <ul className="grid grid-cols-2 gap-px border-t border-line bg-line xl:grid-cols-4">
        {figures.map((f) => (
          <li key={f.label} className="bg-surface">
            <Link href={f.href} className={cn("block h-full px-6 py-5 transition-colors hover:bg-accent-soft sm:px-8", focusRing)}>
              <span className="block text-[13px] text-ink-muted">{f.label}</span>
              <span className="tabular mt-1 block text-[26px] leading-8 font-bold tracking-[-0.02em] text-ink">{f.value}</span>
              <span className="block text-[13px] text-ink-muted">{f.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Thirty days side by side. A day with errors stands taller and carries its count, so the colour is never the only sign. */
function ErrorStrip({ days }: { days: { day: string; errors: number; users: number }[] }) {
  return (
    <figure className="mt-8">
      <ol className="flex h-14 items-end gap-[3px] sm:gap-1" aria-label="Сүүлийн 30 хоногийн алдаа">
        {days.map((d, i) => {
          const recorded = d.day >= FIRST_DAY;
          const text = !recorded ? "бүртгэл эхлээгүй" : d.errors ? `${d.errors} алдаа, ${d.users} хэрэглэгч` : "алдаагүй";
          return (
            <li key={d.day} className="group relative flex h-full min-w-0 flex-1 items-end">
              <span
                className={cn(
                  "tabular grid w-full place-items-center overflow-hidden rounded-[4px] text-[12px] font-semibold text-white",
                  "transition-opacity group-hover:opacity-80",
                  !recorded ? "h-9 bg-line" : d.errors ? "h-full bg-negative" : "h-9 bg-positive",
                )}
              >
                {d.errors ? <span className="max-md:hidden">{d.errors}</span> : null}
              </span>
              <span
                className={cn(
                  "pointer-events-none absolute bottom-full z-10 mb-2 rounded-lg bg-ink px-3 py-1.5 text-[12px] whitespace-nowrap text-white",
                  "opacity-0 transition-opacity group-hover:opacity-100",
                  i < 10 ? "left-0" : i > 19 ? "right-0" : "left-1/2 -translate-x-1/2",
                )}
              >
                {formatDayMonth(d.day)}: {text}
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-3 flex flex-wrap justify-between gap-x-6 gap-y-1 text-[12px] text-ink-muted">
        <span>Сүүлийн 30 хоног</span>
        <span className="flex flex-wrap gap-x-4 gap-y-1">
          <Key className="bg-positive">Алдаагүй</Key>
          <Key className="bg-negative">Алдаатай</Key>
          <Key className="bg-line">Бүртгэл эхлээгүй</Key>
        </span>
      </figcaption>
    </figure>
  );
}

function Key({ className, children }: { className: string; children: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn("size-2.5 rounded-[3px]", className)} />
      {children}
    </span>
  );
}

async function TeacherAccess() {
  const [, { accounts, teachers }] = await withRole(ENGINEER, getAccounts());
  const open = new Set(accounts.filter((a) => a.is_active && !a.banned).map((a) => a.id));
  const signsIn = teachers.filter((t) => t.profile_id && open.has(t.profile_id)).length;
  const waiting = teachers.filter((t) => !t.profile_id);
  return (
    <Panel
      title="Багш нарын эрх"
      description={`${teachers.length} багшаас ${signsIn} нь нэвтэрч чадна`}
      actions={
        <Link href="/system/users" className={linkClasses}>
          Бүгд
        </Link>
      }
      bodyClassName="p-0"
    >
      <div className="px-6 pb-5">
        <div className="h-2 overflow-hidden rounded-full bg-accent-soft" aria-hidden>
          <div className="h-full rounded-full bg-accent" style={{ width: `${teachers.length ? (signsIn / teachers.length) * 100 : 0}%` }} />
        </div>
      </div>
      {waiting.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {waiting.slice(0, 5).map((t) => (
            <li key={t.id} className="flex items-center gap-4 px-6 py-3">
              <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-sunken text-[13px] font-semibold text-ink-muted">
                {initials(t.full_name)}
              </span>
              <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-ink">{t.full_name}</span>
              <Link href={`/system/users/new?teacher=${t.id}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                Эрх олгох
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-t border-line px-6 py-5 text-[15px] text-ink-muted">Бүх багш нэвтрэх эрхтэй.</p>
      )}
    </Panel>
  );
}

async function Checklist() {
  const [, o] = await withRole(ENGINEER, getSystemOverview());
  const items = [
    {
      ok: o.tables_without_rls === 0,
      label: "Бүх хүснэгт хамгаалалттай (RLS)",
      detail: `${o.tables_without_rls} хүснэгтэд унтраалттай`,
    },
    {
      ok: o.demo_logins_active === 0,
      label: "Demo нэвтрэлт хаалттай",
      detail: `${o.demo_logins_active} demo данс нээлттэй: pnpm db:demo-logins off`,
    },
    { ok: o.csp_reports_24h === 0, label: "Гадны код ажиллаагүй (CSP)", detail: `${o.csp_reports_24h} тайлан 24 цагт` },
  ].sort((a, b) => Number(a.ok) - Number(b.ok));
  const open = items.filter((item) => !item.ok).length;
  return (
    <Panel title="Аюулгүй байдал" description={open ? `${open} зүйл анхаарах` : "Бүгд хэвийн"}>
      <ul className="flex flex-col gap-4">
        {items.map((item) => (
          <li key={item.label} className="flex items-start gap-3">
            <span
              className={cn(
                "grid size-7 shrink-0 place-items-center rounded-full [&_svg]:size-4",
                item.ok ? "bg-positive-soft text-positive" : "bg-warning-soft text-warning",
              )}
            >
              {item.ok ? <Check aria-label="Хэвийн" /> : <TriangleAlert aria-label="Анхаарах" />}
            </span>
            <span className="pt-0.5">
              <span className={cn("block text-[15px] text-ink", !item.ok && "font-semibold")}>{item.label}</span>
              {item.ok ? null : <span className="mt-0.5 block text-[13px] text-ink-muted">{item.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

async function RecentErrors() {
  const [, groups] = await withRole(ENGINEER, getErrorGroups({ days: 7, limit: 6 }));
  return (
    <Panel
      title="Сүүлийн алдаанууд"
      bodyClassName="p-0"
      actions={
        <Link href="/system/errors" className={linkClasses}>
          Бүгд
        </Link>
      }
    >
      {groups.length ? (
        <ul className="divide-y divide-line border-t border-line">
          {groups.map((g) => (
            <li key={g.fingerprint}>
              <Link
                href={`/system/errors/${g.fingerprint}`}
                className={cn("flex items-center gap-4 px-6 py-3 transition-colors hover:bg-accent-soft", focusRing)}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-ink">{g.message}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-ink-muted">
                    <Badge tone={(errorKindTones[g.kind ?? ""] ?? "neutral") satisfies Tone}>{errorKindLabels[g.kind ?? ""] ?? g.kind}</Badge>
                    {appLabels[g.app ?? ""]} {g.route}
                    <span className="tabular">{formatDateTime(g.last_seen)}</span>
                  </span>
                </span>
                <span className="tabular shrink-0 text-[15px] font-semibold text-ink">
                  {g.occurrences}
                  <span className="sr-only"> удаа</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Сүүлийн 7 хоногт алдаа гараагүй" className="py-10" />
      )}
    </Panel>
  );
}

async function RecentChanges() {
  const [, rows] = await withRole(ENGINEER, getAuditTrail({}));
  return (
    <Panel
      title="Сүүлийн өөрчлөлтүүд"
      bodyClassName="p-0"
      actions={
        <Link href="/system/audit" className={linkClasses}>
          Бүгд
        </Link>
      }
    >
      <ul className="divide-y divide-line border-t border-line">
        {rows.slice(0, 7).map((r) => (
          <li key={r.id} className="flex items-center gap-4 px-6 py-3">
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">
              {initials(r.actor_name ?? "Систем")}
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-[14px] font-medium text-ink">
                {r.event ? (auditEventLabels[r.event] ?? r.event) : `${auditTableLabels[r.table_name] ?? r.table_name}: ${auditActionLabels[r.action]}`}
              </span>
              <span className="mt-0.5 block truncate text-[12px] text-ink-muted">{r.actor_name ?? "Систем"}</span>
            </span>
            <span className="tabular shrink-0 text-[12px] text-ink-muted">{formatDateTime(r.at)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
