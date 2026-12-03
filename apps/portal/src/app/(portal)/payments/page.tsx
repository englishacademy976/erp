import { enrollmentStatusLabels, formatDate, formatMNT, paymentMethodLabels } from "@eam/db";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ChildSwitcher } from "@/components/child-switcher";
import { Card, Loading, PageTitle } from "@/components/page-title";
import { getActiveStudent, getMoney } from "@/lib/data";

export const metadata: Metadata = { title: "Төлбөр" };

export default function PaymentsPage({ searchParams }: PageProps<"/payments">) {
  return (
    <>
      <PageTitle title="Төлбөр">Анги бүрийн төлбөр, төлсөн түүх</PageTitle>
      <Suspense fallback={<Loading />}>
        <Payments searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Payments({ searchParams }: { searchParams: PageProps<"/payments">["searchParams"] }) {
  const params = await searchParams;
  const { students, active } = await getActiveStudent(typeof params.child === "string" ? params.child : undefined);
  if (!active) return null;
  const { balances, payments } = await getMoney(active.student_id);
  const total = balances.reduce((sum, b) => sum + Math.max(Number(b.balance), 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <ChildSwitcher kids={students} active={active.student_id} path="/payments" />
      <Card>
        <p className="text-[14px] text-ink-muted">Нийт үлдэгдэл</p>
        <p className={`tabular mt-1 text-3xl font-bold ${total > 0 ? "text-negative" : "text-positive"}`}>{total > 0 ? formatMNT(total) : "Төлөгдсөн"}</p>
        {total > 0 ? <p className="mt-1 text-[13px] text-ink-muted">Төлбөрөө академийн захиргаанд эсвэл QPay-ээр төлнө.</p> : null}
      </Card>

      <Card title="Анги бүрээр">
        <ul className="flex flex-col divide-y divide-line">
          {balances.map((b) => (
            <li key={b.group_code} className="py-2.5 text-[14px]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{b.course_name}</span>
                <span className={`tabular font-semibold ${Number(b.balance) > 0 ? "text-negative" : "text-ink-muted"}`}>
                  {Number(b.balance) > 0 ? formatMNT(b.balance) : "Төлөгдсөн"}
                </span>
              </div>
              <p className="tabular text-[12px] text-ink-muted">
                {b.group_code} · {enrollmentStatusLabels[b.status]} · төлөх {formatMNT(b.due)}, төлсөн {formatMNT(b.paid)}
              </p>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Төлсөн түүх">
        {payments.length ? (
          <ul className="flex flex-col divide-y divide-line">
            {payments.map((p) => (
              <li key={p.receipt_no} className="flex items-center justify-between py-2 text-[14px]">
                <span>
                  <span className="tabular block">{formatDate(p.paid_on)}</span>
                  <span className="text-[12px] text-ink-muted">
                    {paymentMethodLabels[p.method]} · {p.receipt_no}
                  </span>
                </span>
                <span className="tabular font-semibold">{formatMNT(p.amount)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[14px] text-ink-muted">Төлбөр бүртгэгдээгүй байна.</p>
        )}
      </Card>
    </div>
  );
}
