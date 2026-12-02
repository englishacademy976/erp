import { formatMNT, options, paymentMethodLabels, ubToday } from "@eam/db";
import { buttonClasses, cn, EmptyState, Field, Input, Select } from "@eam/ui";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { FilterBar } from "@/components/filter-bar";
import { requireRole, STAFF } from "@/lib/auth";
import { findStudents, getPayableEnrollments } from "@/lib/data/finance";
import { recordPayment } from "@/app/(app)/finance/actions";

/**
 * Recording a payment in two steps: find the student, then pick the class (enrolment) the money is for.
 * The amount defaults to what is still owed on that class.
 */
export async function PaymentView({ studentId, q }: { studentId?: string; q?: string }) {
  if (!studentId) return <PickStudent q={q} />;
  const [, { student, enrollments }] = await Promise.all([requireRole(STAFF), getPayableEnrollments(studentId)]);
  if (!student) return <PickStudent q={q} />;
  const payable = enrollments.filter((e) => e.status !== "transferred");
  const first = payable.find((e) => (e.balance?.balance ?? 0) > 0) ?? payable[0];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-paper px-4 py-3">
        <div>
          <p className="text-[15px] font-semibold text-ink">
            {student.last_name} {student.first_name}
          </p>
          <p className="tabular text-[13px] text-ink-muted">
            {student.code}
            {student.phone ? `, ${student.phone}` : ""}
          </p>
        </div>
        <Link href="/finance/payments/new" className={buttonClasses({ variant: "ghost", size: "sm" })}>
          Өөр суралцагч
        </Link>
      </div>
      {payable.length ? (
        <ActionForm action={recordPayment} submitLabel="Төлбөр бүртгэх" footerClassName="border-t border-line pt-4">
          <Field label="Анги" htmlFor="enrollment_id">
            <Select id="enrollment_id" name="enrollment_id" defaultValue={first?.id}>
              {payable.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.groups?.code}: үлдэгдэл {formatMNT(e.balance?.balance ?? 0)} / {formatMNT(e.balance?.due ?? 0)}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Дүн (₮)" htmlFor="amount">
              <Input id="amount" name="amount" type="number" min={1} step={1} required defaultValue={Math.max(first?.balance?.balance ?? 0, 0) || ""} />
            </Field>
            <Field label="Хэлбэр" htmlFor="method">
              <Select id="method" name="method" defaultValue="qpay">
                {options(paymentMethodLabels).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Огноо" htmlFor="paid_on">
              <Input id="paid_on" name="paid_on" type="date" required defaultValue={ubToday()} />
            </Field>
          </div>
          <Field label="Тайлбар" htmlFor="note">
            <Input id="note" name="note" placeholder="Жишээ: 2-р хувааж төлөлт" />
          </Field>
        </ActionForm>
      ) : (
        <EmptyState
          title="Энэ суралцагч ангид элсээгүй байна"
          action={
            <Link href={`/students/${student.id}`} className={buttonClasses({ variant: "secondary" })}>
              Суралцагчийг нээх
            </Link>
          }
        >
          Төлбөр нь ангийн элсэлттэй холбогддог. Эхлээд ангид элсүүлнэ үү.
        </EmptyState>
      )}
    </div>
  );
}

async function PickStudent({ q }: { q?: string }) {
  const [, students] = await Promise.all([requireRole(STAFF), findStudents(q)]);
  return (
    <div className="flex flex-col gap-4">
      <FilterBar action="/finance/payments/new" q={q} placeholder="Нэр, утас эсвэл EAM-код" />
      {q ? (
        students.length ? (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {students.map((s) => (
              <li key={s.id}>
                <Link href={`/finance/payments/new?student=${s.id}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-paper">
                  <span>
                    <span className="block text-[15px] font-medium text-ink">
                      {s.last_name} {s.first_name}
                    </span>
                    <span className="block text-xs text-ink-muted">
                      <span className="tabular">{s.code}</span>, {s.phone ?? "утасгүй"}
                      {s.active_groups?.length ? `, ${s.active_groups.join(", ")}` : ""}
                    </span>
                  </span>
                  <span className={cn("tabular text-sm whitespace-nowrap", (s.balance ?? 0) > 0 ? "font-medium text-negative" : "text-ink-muted")}>
                    {(s.balance ?? 0) > 0 ? formatMNT(s.balance) : "Өргүй"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Суралцагч олдсонгүй">Нэр, утасны дугаараа шалгаад дахин хайна уу.</EmptyState>
        )
      ) : (
        <p className="py-6 text-center text-[14px] text-ink-muted">Төлбөр төлж буй суралцагчийн нэр эсвэл утсаар хайна уу.</p>
      )}
    </div>
  );
}
