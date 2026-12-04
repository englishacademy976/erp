import { addDays, formatDateTime, formatDayMonth, formatNumber, ubDate, ubToday } from "@eam/db";
import { buttonClasses, cn, EmptyState, focusRing, linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import {
  BookOpen,
  Bug,
  Check,
  Clock3,
  Database,
  GraduationCap,
  KeyRound,
  LogIn,
  PencilLine,
  TriangleAlert,
  UserRoundCheck,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { CONSOLE_COLORS } from "@/components/charts/format";
import { ColumnChart, TrendChart } from "@/components/charts/lazy";
import { withRole } from "@/lib/auth";
import { getAccounts, getAuditTrail, getErrorGroups, getErrorTimeline, getSystemOverview } from "@/lib/data/system";
import { initials } from "@/lib/initials";
import { appLabels, auditActionLabels, auditEventLabels, auditTableLabels, formatBytes } from "@/lib/system-labels";

const ENGINEER = ["engineer"] as const;
/** The first day errors were recorded: earlier days have no value, which is not the same as no errors. */
const FIRST_DAY = "2026-12-03";
const CHART_DAYS = 14;

type Accounts = Awaited<ReturnType<typeof getAccounts>>;

const isOpen = (a: Accounts["accounts"][number]) => a.is_active && !a.banned;

/** The teachers, whoever still waits for access first, each with the account they sign in with. */
function teacherAccess({ accounts, teachers }: Accounts) {
  const open = new Map(accounts.filter(isOpen).map((a) => [a.id, a]));
  const rows = teachers.map((t) => ({ ...t, account: open.get(t.profile_id) })).sort((a, b) => Number(Boolean(a.account)) - Number(Boolean(b.account)));
  return { rows, signsIn: rows.filter((t) => t.account).length };
}

export async function Figures() {
  const [, [o, people]] = await withRole(ENGINEER, Promise.all([getSystemOverview(), getAccounts()]));
  const { rows, signsIn } = teacherAccess(people);
  const waiting = rows.length - signsIn;
  return (
    <ul className="grid gap-6 sm:grid-cols-2 xl:grid-cols-4">
      <Figure href="/system/errors" icon={Bug} label="Алдаа, 24 цагт" value={formatNumber(o.errors_24h)}>
        <Strong good={!o.errors_7d}>{formatNumber(o.errors_7d)}</Strong> сүүлийн 7 хоногт
      </Figure>
      <Figure href="/system/users" icon={LogIn} label="Нэвтэрсэн хүн" value={formatNumber(o.signins_24h)}>
        <Strong good>{formatNumber(o.accounts_active)}</Strong> данснаас, 24 цагт
      </Figure>
      <Figure href="/system/users" icon={UserRoundCheck} label="Эрхтэй багш" value={formatNumber(signsIn)}>
        {waiting ? (
          <>
            <Strong>{waiting}</Strong> багш эрх хүлээж байна
          </>
        ) : (
          <>
            <Strong good>Бүгд</Strong> нэвтэрч чадна
          </>
        )}
      </Figure>
      <Figure href="/system/database" icon={Database} label="Өгөгдлийн сан" value={formatBytes(o.database_bytes)}>
        {o.tables_without_rls ? (
          <>
            <Strong>{o.tables_without_rls}</Strong> хүснэгт хамгаалалтгүй
          </>
        ) : (
          <>
            <Strong good>Бүгд</Strong> хамгаалалттай
          </>
        )}
      </Figure>
    </ul>
  );
}

function Strong({ good = false, children }: { good?: boolean; children: ReactNode }) {
  return <strong className={cn("tabular font-bold", good ? "text-positive" : "text-negative")}>{children}</strong>;
}

function Figure({ href, icon: Icon, label, value, children }: { href: string; icon: LucideIcon; label: string; value: string; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className={cn("block h-full rounded-xl border border-line bg-surface shadow-(--shadow-card) transition-colors hover:border-line-strong", focusRing)}
      >
        <span className="flex items-start justify-between gap-3 p-3 pl-5">
          <span className="min-w-0 pt-1">
            <span className="block truncate text-[14px] text-ink-muted">{label}</span>
            <span className="tabular block text-2xl font-bold tracking-[-0.015em] text-ink">{value}</span>
          </span>
          <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-lg bg-linear-to-b from-accent to-accent-strong text-white shadow-md">
            <Icon className="size-5" />
          </span>
        </span>
        <span className="mx-5 block border-t border-line py-3 text-[14px] text-ink-muted">{children}</span>
      </Link>
    </li>
  );
}

function ChartCard({ title, description, note, children }: { title: string; description: ReactNode; note: string; children: ReactNode }) {
  return (
    <Panel title={title} description={description} bodyClassName="px-5 pb-0">
      <div className="h-[200px] overflow-hidden">{children}</div>
      <p className="mt-4 flex items-center gap-1.5 border-t border-line py-3.5 text-[13px] text-ink-muted">
        <Clock3 aria-hidden className="size-4 shrink-0" />
        {note}
      </p>
    </Panel>
  );
}

/** A count axis from zero to a round number above every value, so the grid lines fall on whole values. */
const countAxis = (values: (number | null)[]): [number, number] => [0, Math.ceil((Math.max(0, ...values.map(Number)) + 1) / 4) * 4];

export async function LastVisits() {
  const [, { accounts }] = await withRole(ENGINEER, getAccounts());
  const today = ubToday();
  const visits = accounts.filter(isOpen).map((a) => a.last_sign_in_at && ubDate(a.last_sign_in_at));
  const between = (from: string, to: string) => visits.filter((day) => day && day >= from && day <= to).length;
  const data = [
    { ago: "0", people: between(today, today) },
    { ago: "1–6", people: between(addDays(today, -6), addDays(today, -1)) },
    { ago: "7–29", people: between(addDays(today, -29), addDays(today, -7)) },
    { ago: "30+", people: between("2000-01-01", addDays(today, -30)) },
    { ago: "Үгүй", people: visits.filter((day) => !day).length },
  ];
  const last = accounts.map((a) => a.last_sign_in_at ?? "").reduce((a, b) => (b > a ? b : a), "");
  return (
    <ChartCard
      title="Хэрэглэгчдийн идэвх"
      description="Сүүлд нэвтэрснээс хойш, хоног"
      note={last ? `сүүлд нэвтэрсэн ${formatDateTime(last)}` : "нэвтэрсэн хүн алга"}
    >
      <ColumnChart data={data} xKey="ago" series={[{ key: "people", label: "хүн", color: CONSOLE_COLORS.use }]} height={200} />
    </ChartCard>
  );
}

export async function ErrorTrend() {
  const [, [o, days, [latest]]] = await withRole(
    ENGINEER,
    Promise.all([getSystemOverview(), getErrorTimeline(CHART_DAYS), getErrorGroups({ days: 90, limit: 1 })]),
  );
  const data = days.map((d) => ({ day: d.day, errors: d.day < FIRST_DAY ? null : d.errors }));
  return (
    <ChartCard
      title="Алдаа"
      description={
        <>
          <Strong good={!o.errors_24h}>{o.errors_24h}</Strong> алдаа сүүлийн 24 цагт
        </>
      }
      note={latest ? `сүүлийн алдаа ${formatDateTime(latest.last_seen)}` : "алдаа бүртгэгдээгүй"}
    >
      <TrendChart
        data={data}
        xKey="day"
        xFormat="day"
        series={[{ key: "errors", label: "алдаа", color: CONSOLE_COLORS.errors }]}
        domain={countAxis(data.map((d) => d.errors))}
        height={200}
        points
      />
    </ChartCard>
  );
}

export async function AccessTrend() {
  const [, { accounts }] = await withRole(ENGINEER, getAccounts());
  const today = ubToday();
  const given = accounts.filter(isOpen).map((a) => ubDate(a.created_at));
  const data = Array.from({ length: CHART_DAYS }, (_, i) => {
    const day = addDays(today, i - CHART_DAYS + 1);
    return { day, people: given.filter((d) => d <= day).length };
  });
  const last = given.toSorted().at(-1);
  return (
    <ChartCard
      title="Нэвтрэх эрхтэй хүн"
      description={`Сүүлийн ${CHART_DAYS} хоногийн өсөлт`}
      note={last ? `сүүлд эрх олгосон ${formatDayMonth(last)}` : "эрх олгоогүй байна"}
    >
      <TrendChart
        data={data}
        xKey="day"
        xFormat="day"
        series={[{ key: "people", label: "хүн", color: CONSOLE_COLORS.use }]}
        domain={countAxis(data.map((d) => d.people))}
        height={200}
        points
      />
    </ChartCard>
  );
}

const ALL = (href: string) => (
  <Link href={href} className={linkClasses}>
    Бүгд
  </Link>
);

export async function TeacherAccess() {
  const [, people] = await withRole(ENGINEER, getAccounts());
  const { rows, signsIn } = teacherAccess(people);
  return (
    <Panel
      title="Багш нарын эрх"
      description={
        <span className="flex items-center gap-1.5 text-[14px]">
          <Check aria-hidden className="size-4 text-positive" />
          <span>
            <strong className="font-bold text-ink">{signsIn} багш</strong> нэвтэрч чадна, нийт {rows.length}
          </span>
        </span>
      }
      actions={ALL("/system/users")}
      bodyClassName="p-0 pb-2"
    >
      <Table>
        <THead>
          <TR>
            <TH>Багш</TH>
            <TH className="max-md:hidden">Gmail</TH>
            <TH className="max-sm:hidden">Сүүлд нэвтэрсэн</TH>
            <TH>
              <span className="sr-only">Эрх</span>
            </TH>
          </TR>
        </THead>
        <TBody>
          {rows.slice(0, 7).map((t) => (
            <TR key={t.id}>
              <TD className="h-14">
                <span className="flex items-center gap-3">
                  <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-sunken text-[13px] font-semibold text-ink-muted">
                    {initials(t.full_name)}
                  </span>
                  <span className="font-semibold whitespace-nowrap">{t.full_name}</span>
                </span>
              </TD>
              <TD className="max-w-56 truncate text-ink-muted max-md:hidden">{t.account?.email ?? "—"}</TD>
              <TD className="tabular text-ink-muted max-sm:hidden">{formatDateTime(t.account?.last_sign_in_at)}</TD>
              <TD className="text-right">
                {t.account ? (
                  <span className="text-[13px] font-medium text-positive">Эрхтэй</span>
                ) : t.profile_id ? (
                  <span className="text-[13px] font-medium text-negative">Хаалттай</span>
                ) : (
                  <Link href={`/system/users/new?teacher=${t.id}`} className={buttonClasses({ size: "sm" })}>
                    Эрх олгох
                  </Link>
                )}
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
    </Panel>
  );
}

const CHANGE_ICONS: Record<string, LucideIcon> = {
  profiles: KeyRound,
  "auth.sessions": KeyRound,
  payments: Wallet,
  expenses: Wallet,
  enrollments: GraduationCap,
  students: GraduationCap,
  teachers: UsersRound,
  groups: UsersRound,
  courses: BookOpen,
};
const CHANGE_COLORS: Record<string, string> = { insert: "text-positive", update: "text-cyan", delete: "text-negative", event: "text-violet" };

export async function RecentChanges() {
  const [, [o, rows]] = await withRole(ENGINEER, Promise.all([getSystemOverview(), getAuditTrail({})]));
  return (
    <Panel
      title="Сүүлийн өөрчлөлтүүд"
      description={
        <span className="text-[14px]">
          <strong className="tabular font-bold text-ink">{formatNumber(o.audit_events_24h)}</strong> өөрчлөлт 24 цагт
        </span>
      }
      actions={ALL("/system/audit")}
    >
      {rows.length ? (
        <ol>
          {rows.slice(0, 7).map((r) => {
            const Icon = CHANGE_ICONS[r.table_name] ?? PencilLine;
            return (
              <li key={r.id} className="group relative flex gap-4 pb-5 last:pb-0">
                <span aria-hidden className="absolute top-7 bottom-1 left-[9.5px] w-px bg-line-strong group-last:hidden" />
                <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", CHANGE_COLORS[r.action])} />
                <span className="min-w-0">
                  <span className="block text-[14px] leading-5 font-semibold text-ink">
                    {r.event
                      ? (auditEventLabels[r.event] ?? r.event)
                      : `${auditTableLabels[r.table_name] ?? r.table_name} ${auditActionLabels[r.action]?.toLowerCase()}`}
                  </span>
                  <span className="tabular mt-0.5 block truncate text-[12px] text-ink-muted">
                    {formatDateTime(r.at)}, {r.actor_name ?? "Систем"}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-[14px] text-ink-muted">Өөрчлөлт бүртгэгдээгүй байна.</p>
      )}
    </Panel>
  );
}

export async function RecentErrors() {
  const [, groups] = await withRole(ENGINEER, getErrorGroups({ days: 7, limit: 5 }));
  return (
    <Panel title="Сүүлийн алдаанууд" description="Сүүлийн 7 хоног" actions={ALL("/system/errors")} bodyClassName="p-0 pb-2">
      {groups.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Алдаа</TH>
              <TH className="text-right">Удаа</TH>
              <TH className="max-sm:hidden">Сүүлд</TH>
            </TR>
          </THead>
          <TBody>
            {groups.map((g) => (
              <TR key={g.fingerprint}>
                <TD className="h-14 w-full max-w-0">
                  <Link href={`/system/errors/${g.fingerprint}`} className="block truncate font-semibold hover:underline">
                    {g.message}
                  </Link>
                  <span className="block truncate text-[12px] text-ink-muted">
                    {appLabels[g.app ?? ""]} {g.route}
                  </span>
                </TD>
                <TD className="tabular text-right">{g.occurrences}</TD>
                <TD className="tabular text-ink-muted max-sm:hidden">{formatDateTime(g.last_seen)}</TD>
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

export async function Checklist() {
  const [, o] = await withRole(ENGINEER, getSystemOverview());
  const items = [
    {
      ok: o.tables_without_rls === 0,
      label: o.tables_without_rls ? "Хамгаалалтгүй хүснэгт байна (RLS)" : "Бүх хүснэгт хамгаалалттай (RLS)",
      detail: `${o.tables_without_rls} хүснэгтэд унтраалттай`,
    },
    {
      ok: o.demo_logins_active === 0,
      label: o.demo_logins_active ? "Demo данс нээлттэй байна" : "Demo данс хаалттай",
      detail: `${o.demo_logins_active} данс. Хаах: pnpm db:demo-logins off`,
    },
    {
      ok: o.csp_reports_24h === 0,
      label: o.csp_reports_24h ? "Гадны код ажиллах гэж оролдсон (CSP)" : "Гадны код ажиллаагүй (CSP)",
      detail: `${o.csp_reports_24h} тайлан 24 цагт`,
    },
  ].sort((a, b) => Number(a.ok) - Number(b.ok));
  const open = items.filter((item) => !item.ok).length;
  return (
    <Panel title="Аюулгүй байдал" description={open ? `${open} зүйл анхаарах` : "Бүгд хэвийн"}>
      <ul className="flex flex-col gap-4">
        {items.map((item) => (
          <li key={item.label} className="flex items-start gap-4">
            {item.ok ? (
              <Check aria-label="Хэвийн" className="mt-0.5 size-5 shrink-0 text-positive" />
            ) : (
              <TriangleAlert aria-label="Анхаарах" className="mt-0.5 size-5 shrink-0 text-warning" />
            )}
            <span>
              <span className={cn("block text-[14px] text-ink", !item.ok && "font-semibold")}>{item.label}</span>
              {item.ok ? null : <span className="mt-0.5 block text-[12px] text-ink-muted">{item.detail}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
