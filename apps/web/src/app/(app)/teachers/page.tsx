import { addDays, employmentLabels, formatMNT, formatMonth, formatNumber, programLabels, startOfMonth, ubToday } from "@eam/db";
import { buttonClasses, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { isManager, requireRole, STAFF } from "@/lib/auth";
import { listTeachers } from "@/lib/data/teachers";
import { param, type SearchParams } from "@/lib/data/util";

export const metadata: Metadata = { title: "Багш нар" };

const hours = (n: number | undefined) => `${formatNumber(n ?? 0, 1).replace(/\.0$/, "")}`;

export default function TeachersPage({ searchParams }: PageProps<"/teachers">) {
  return (
    <Suspense fallback={<Skeleton className="h-[600px] rounded-[10px]" />}>
      <Teachers searchParams={searchParams} />
    </Suspense>
  );
}

async function Teachers({ searchParams }: { searchParams: Promise<SearchParams> }) {
  // The default month is the current one: read the clock only at request time.
  const [params] = await Promise.all([searchParams, connection()]);
  const today = ubToday();
  const monthParam = param(params, "month");
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? `${monthParam}-01` : startOfMonth(today);
  // Role check and data load run side by side; RLS already hides rates from anyone who is not staff.
  const [user, teachers] = await Promise.all([requireRole(STAFF), listTeachers(month)]);
  const prev = startOfMonth(addDays(month, -1));
  const next = startOfMonth(addDays(month, 40));
  const totals = teachers.reduce(
    (acc, t) => ({
      teaching: acc.teaching + (t.hours?.teaching_hours ?? 0),
      extra: acc.extra + (t.hours?.extra_hours ?? 0),
      pay: acc.pay + (t.hours?.total_pay ?? 0),
    }),
    { teaching: 0, extra: 0, pay: 0 },
  );

  return (
    <>
      <PageHeader
        title="Багш нар, цагийн тооцоо"
        description="Заасан хичээл болон бүртгэсэн нэмэлт цагаар цагийн хөлсийг тооцно. Цуцлагдсан хичээл тооцогдохгүй."
        actions={
          isManager(user.role) ? (
            <Link href="/teachers/new" className={buttonClasses()}>
              Багш нэмэх
            </Link>
          ) : null
        }
      />
      <Panel
        bodyClassName="p-0"
        title={formatMonth(month, true)}
        description={`Нийт ${hours(totals.teaching)} цаг заасан, ${hours(totals.extra)} цаг нэмэлт, цалин ${formatMNT(totals.pay)}`}
        actions={
          <>
            <Link href={`/teachers?month=${prev.slice(0, 7)}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              Өмнөх сар
            </Link>
            {next <= startOfMonth(today) ? (
              <Link href={`/teachers?month=${next.slice(0, 7)}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                Дараах сар
              </Link>
            ) : null}
          </>
        }
      >
        <Table>
          <THead>
            <TR>
              <TH>Багш</TH>
              <TH>Хөтөлбөр</TH>
              <TH>Төрөл</TH>
              <TH className="text-right">Цагийн хөлс</TH>
              <TH className="text-right">Хичээл</TH>
              <TH className="text-right">Заасан цаг</TH>
              <TH className="text-right">Нэмэлт цаг</TH>
              <TH className="text-right">Цалин</TH>
            </TR>
          </THead>
          <TBody>
            {teachers.map((t) => (
              <TR key={t.id} className={t.is_active ? "" : "opacity-60"}>
                <TD>
                  <Link href={`/teachers/${t.id}`} className="flex items-center gap-2 font-medium hover:underline">
                    <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: t.color }} />
                    {t.full_name}
                  </Link>
                  <span className="block pl-[18px] text-xs text-ink-muted">{t.branches?.name}</span>
                </TD>
                <TD className="max-w-52 text-[13px] text-ink-muted">{t.specialties.map((p) => programLabels[p]).join(", ")}</TD>
                <TD className="text-[13px]">{employmentLabels[t.employment]}</TD>
                <TD className="tabular text-right">{formatMNT(t.hourly_rate)}</TD>
                <TD className="tabular text-right">{t.hours?.sessions ?? 0}</TD>
                <TD className="tabular text-right">{hours(t.hours?.teaching_hours)}</TD>
                <TD className="tabular text-right text-ink-muted">{hours(t.hours?.extra_hours)}</TD>
                <TD className="tabular text-right font-medium">{formatMNT(t.hours?.total_pay ?? 0)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Panel>
    </>
  );
}
