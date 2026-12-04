import {
  addDays,
  expenseCategoryLabels,
  formatDate,
  formatMNT,
  formatMNTCompact,
  formatMonth,
  paymentMethodLabels,
  programLabels,
  startOfMonth,
  ubToday,
} from "@eam/db";
import { Button, buttonClasses, cn, EmptyState, linkClasses, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarList } from "@/components/charts/bar-list";
import { ChartTable } from "@/components/charts/chart-table";
import { ColumnChart } from "@/components/charts/lazy";
import { SERIES_COLORS } from "@/components/charts/format";
import { FilterBar } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { hasRole, isStaff, requireReader, requireUser, STAFF, type CurrentUser } from "@/lib/auth";
import { getDebtors, getFinanceMonth } from "@/lib/data/finance";
import { param, type SearchParams } from "@/lib/data/util";
import { deleteExpense } from "./actions";

export const metadata: Metadata = { title: "Санхүү" };

const TABS = [
  { key: "overview", label: "Тойм" },
  { key: "payments", label: "Төлбөрүүд" },
  { key: "debtors", label: "Авлага" },
  { key: "expenses", label: "Зардал" },
] as const;
type Tab = (typeof TABS)[number]["key"];

export default function FinancePage({ searchParams }: PageProps<"/finance">) {
  return (
    <>
      <PageHeader
        title="Санхүү"
        description="Сургалтын төлбөрийн орлого, авлага, зардал."
        actions={
          <Suspense fallback={null}>
            <NewPaymentButton />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-[640px] rounded-[10px]" />}>
        <Finance searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewPaymentButton() {
  const user = await requireUser();
  if (!isStaff(user.role)) return null;
  return (
    <Link href="/finance/payments/new" className={buttonClasses()}>
      Төлбөр бүртгэх
    </Link>
  );
}

async function Finance({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [user, params] = await Promise.all([requireReader(STAFF), searchParams]);
  const tabParam = param(params, "tab");
  const tab: Tab = TABS.some((t) => t.key === tabParam) ? (tabParam as Tab) : "overview";
  const today = ubToday();
  const monthParam = param(params, "month");
  const month = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? `${monthParam}-01` : startOfMonth(today);
  const prev = startOfMonth(addDays(month, -1));
  const next = startOfMonth(addDays(month, 40));
  const link = (t: Tab, m = month) => `/finance?tab=${t}&month=${m.slice(0, 7)}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Санхүүгийн хэсгүүд" className="flex gap-1 rounded-lg border border-line bg-surface p-1">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={link(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-1.5 text-[13px] text-ink-muted hover:text-ink",
                tab === t.key && "bg-accent-soft font-medium text-accent hover:text-accent",
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>
        {tab !== "debtors" ? (
          <div className="flex items-center gap-2">
            <Link href={link(tab, prev)} className={buttonClasses({ variant: "secondary", size: "sm" })}>
              Өмнөх сар
            </Link>
            <span className="min-w-28 text-center text-sm font-medium">{formatMonth(month, true)}</span>
            {next <= startOfMonth(today) ? (
              <Link href={link(tab, next)} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                Дараах сар
              </Link>
            ) : (
              <span className="w-[84px]" />
            )}
          </div>
        ) : null}
      </div>

      {tab === "debtors" ? <Debtors q={param(params, "q")} collects={isStaff(user.role)} /> : <MonthView tab={tab} month={month} user={user} />}
    </div>
  );
}

async function MonthView({ tab, month, user }: { tab: Exclude<Tab, "debtors">; month: string; user: CurrentUser }) {
  const data = await getFinanceMonth(month);
  const revenue = data.payments.reduce((s, p) => s + p.amount, 0);
  const spent = data.expenses.reduce((s, e) => s + e.amount, 0);
  const byMethod = Object.entries(
    data.payments.reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.method]: (acc[p.method] ?? 0) + p.amount }), {}),
  ).toSorted((a, b) => b[1] - a[1]);
  const byCategory = Object.entries(
    data.expenses.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.category]: (acc[e.category] ?? 0) + e.amount }), {}),
  ).toSorted((a, b) => b[1] - a[1]);
  const profitSeries = data.revenue.map((r) => ({ ...r, profit: r.revenue - r.expenses }));

  if (tab === "payments") {
    return (
      <Panel title={`${formatMonth(month, true)}ын төлбөрүүд`} description={`${data.payments.length} гүйлгээ, нийт ${formatMNT(revenue)}`} bodyClassName="p-0">
        {data.payments.length ? (
          <Table>
            <THead>
              <TR>
                <TH>Огноо</TH>
                <TH>Баримт</TH>
                <TH>Суралцагч</TH>
                <TH>Анги</TH>
                <TH>Хэлбэр</TH>
                <TH className="text-right">Дүн</TH>
              </TR>
            </THead>
            <TBody>
              {data.payments.map((p) => (
                <TR key={p.id}>
                  <TD className="tabular">{formatDate(p.paid_on)}</TD>
                  <TD className="tabular text-ink-muted">{p.receipt_no}</TD>
                  <TD>
                    <Link href={`/students/${p.students?.id}`} className="font-medium hover:underline">
                      {p.students?.last_name} {p.students?.first_name}
                    </Link>
                  </TD>
                  <TD className="text-[13px]">{p.enrollments?.groups?.code}</TD>
                  <TD className="text-[13px]">{paymentMethodLabels[p.method]}</TD>
                  <TD className="tabular text-right font-medium">{formatMNT(p.amount)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="Энэ сард төлбөр бүртгэгдээгүй байна" />
        )}
      </Panel>
    );
  }

  if (tab === "expenses") {
    const canEdit = hasRole(user.role, ["admin"]);
    return (
      <div>
        <Panel
          title={`${formatMonth(month, true)}ын зардал`}
          description={`Нийт ${formatMNT(spent)}`}
          actions={
            canEdit ? (
              <Link href="/finance/expenses/new" className={linkClasses}>
                Зардал бүртгэх
              </Link>
            ) : null
          }
          bodyClassName="p-0"
        >
          {data.expenses.length ? (
            <Table>
              <THead>
                <TR>
                  <TH>Огноо</TH>
                  <TH>Ангилал</TH>
                  <TH>Тайлбар</TH>
                  <TH className="text-right">Дүн</TH>
                  {canEdit ? <TH /> : null}
                </TR>
              </THead>
              <TBody>
                {data.expenses.map((e) => (
                  <TR key={e.id}>
                    <TD className="tabular">{formatDate(e.spent_on)}</TD>
                    <TD className="text-[13px]">{expenseCategoryLabels[e.category]}</TD>
                    <TD className="text-[13px] text-ink-muted">{e.description}</TD>
                    <TD className="tabular text-right font-medium">{formatMNT(e.amount)}</TD>
                    {canEdit ? (
                      <TD className="w-10">
                        <form action={deleteExpense.bind(null, e.id)}>
                          <Button type="submit" variant="ghost" size="sm" className="px-1.5" title="Устгах">
                            <X aria-hidden />
                            <span className="sr-only">Устгах</span>
                          </Button>
                        </form>
                      </TD>
                    ) : null}
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState title="Энэ сард зардал бүртгэгдээгүй байна" />
          )}
        </Panel>
      </div>
    );
  }

  return (
    <>
      <StatStrip
        className="xl:grid-cols-5"
        stats={[
          { label: "Орлого", value: formatMNTCompact(revenue), note: `${data.payments.length} гүйлгээ` },
          { label: "Зардал", value: formatMNTCompact(spent) },
          {
            label: "Цэвэр ашиг",
            value: formatMNTCompact(revenue - spent),
            tone: revenue - spent >= 0 ? "positive" : "negative",
            note: revenue - spent >= 0 ? "Ашигтай" : "Алдагдалтай",
          },
          { label: "Нийт авлага", value: formatMNTCompact(data.summary.outstanding), note: "Одоогийн байдлаар", tone: "negative" },
          { label: "Дундаж төлбөр", value: formatMNTCompact(data.payments.length ? revenue / data.payments.length : 0) },
        ]}
      />
      <Panel title="Сар бүрийн орлого, зардал" description="Сүүлийн 12 сар">
        <ColumnChart
          data={profitSeries}
          xKey="month"
          xFormat="month"
          format="mnt"
          height={280}
          series={[
            { key: "revenue", label: "Орлого", color: SERIES_COLORS[0] },
            { key: "expenses", label: "Зардал", color: SERIES_COLORS[1] },
          ]}
        />
        <ChartTable
          data={profitSeries}
          xKey="month"
          xFormat="month"
          format="mnt"
          columns={[
            { key: "revenue", label: "Орлого" },
            { key: "expenses", label: "Зардал" },
            { key: "profit", label: "Ашиг" },
          ]}
        />
      </Panel>
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Хөтөлбөрөөр" description="Энэ сарын орлого">
          <BarList format="mnt" items={data.programs.map((p) => ({ label: programLabels[p.program], value: p.revenue }))} />
        </Panel>
        <Panel title="Төлбөрийн хэлбэрээр">
          <BarList format="mnt" items={byMethod.map(([m, v]) => ({ label: paymentMethodLabels[m as keyof typeof paymentMethodLabels], value: v }))} />
        </Panel>
        <Panel title="Зардлын ангиллаар">
          <BarList
            format="mnt"
            color={SERIES_COLORS[1]}
            items={byCategory.map(([c, v]) => ({ label: expenseCategoryLabels[c as keyof typeof expenseCategoryLabels], value: v }))}
          />
        </Panel>
      </div>
    </>
  );
}

async function Debtors({ q, collects }: { q?: string; collects: boolean }) {
  const debtors = await getDebtors(q);
  const total = debtors.reduce((s, d) => s + (d.balance ?? 0), 0);
  return (
    <Panel
      title="Төлбөрийн үлдэгдэлтэй суралцагчид"
      description={`${debtors.length} суралцагч, нийт ${formatMNT(total)}. Ангиа орхисон хүмүүс орсон.`}
      bodyClassName="p-0"
    >
      <div className="border-b border-line px-5 py-3">
        <FilterBar action="/finance" q={q} placeholder="Нэр, утас, код" hidden={{ tab: "debtors" }} />
      </div>
      {debtors.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Суралцагч</TH>
              <TH>Утас</TH>
              <TH className="text-right">Төлөх</TH>
              <TH className="text-right">Төлсөн</TH>
              <TH className="text-right">Үлдэгдэл</TH>
              <TH className="text-right">Сүүлд төлсөн</TH>
              {collects ? <TH /> : null}
            </TR>
          </THead>
          <TBody>
            {debtors.map((d) => (
              <TR key={d.student_id}>
                <TD>
                  <Link href={`/students/${d.student_id}`} className="font-medium hover:underline">
                    {d.last_name} {d.first_name}
                  </Link>
                  <span className="tabular block text-xs text-ink-muted">{d.code}</span>
                </TD>
                <TD className="tabular text-[13px]">
                  {d.phone ?? "—"}
                  {d.guardian_phone ? <span className="block text-xs text-ink-muted">Асран хамгаалагч {d.guardian_phone}</span> : null}
                </TD>
                <TD className="tabular text-right">{formatMNT(d.due)}</TD>
                <TD className="tabular text-right text-ink-muted">{formatMNT(d.paid)}</TD>
                <TD className="tabular text-right font-medium text-negative">{formatMNT(d.balance)}</TD>
                <TD className="tabular text-right text-ink-muted">{formatDate(d.last_paid_on)}</TD>
                {collects ? (
                  <TD className="text-right">
                    <Link href={`/finance/payments/new?student=${d.student_id}`} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                      Төлбөр авах
                    </Link>
                  </TD>
                ) : null}
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Авлага алга">Бүх суралцагч төлбөрөө төлсөн байна.</EmptyState>
      )}
    </Panel>
  );
}
