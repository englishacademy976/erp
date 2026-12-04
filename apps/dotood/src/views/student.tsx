import {
  enrollmentStatusLabels,
  enrollmentStatusTones,
  examLabels,
  formatDate,
  formatMNT,
  formatNumber,
  formatPercent,
  leadSourceLabels,
  levelLabels,
  options,
  paymentMethodLabels,
  programLabels,
  studentStatusLabels,
  studentStatusTones,
  ubToday,
} from "@eam/db";
import { Badge, buttonClasses, cn, EmptyState, Field, Input, Panel, Select, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ActionForm } from "@/components/action-form";
import { SERIES_COLORS } from "@/components/charts/format";
import { TrendChart } from "@/components/charts/lazy";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { PortalAccess } from "@/components/portal-access";
import { StatusBadge } from "@/components/status-badge";
import { StudentFields } from "@/components/student-fields";
import { ADMISSIONS, canAdmit, hasRole, isManager, isStaff, maySee, requireUser, STAFF, TEACHING, withRole, requireRole } from "@/lib/auth";
import { getOpenGroups, getStudent } from "@/lib/data/students";
import { addExamResult, createStudent, enrollStudent, setEnrollmentStatus, updateStudent } from "@/app/(staff)/students/actions";

export type ViewVariant = "page" | "modal";

/** The student's name, for a dialog title. Shares the cached getStudent call with the body. */
export async function StudentTitle({ id }: { id: string }) {
  const data = await getStudent(id);
  return data ? `${data.student.last_name} ${data.student.first_name}` : "Суралцагч";
}

/** Everything about one student: profile, classes with attendance and balance, exam results, payments. */
export async function StudentView({ id, variant }: { id: string; variant: ViewVariant }) {
  const [user, data] = await Promise.all([requireUser(), getStudent(id)]);
  if (!data) notFound();
  const { student: s, enrollments, payments, exams } = data;
  const manager = isManager(user.role);
  const staff = maySee(user.role, STAFF);
  const admit = canAdmit(user.role);
  const teaching = maySee(user.role, TEACHING);
  const totalBalance = enrollments.reduce((sum, e) => sum + Math.max(e.balance?.balance ?? 0, 0), 0);
  const mockType = (["ielts_mock", "toefl_mock", "sat_mock"] as const).find((t) => exams.some((e) => e.exam === t));
  const mocks = exams.filter((e) => e.exam === mockType);

  const badges = (
    <span className="flex flex-wrap items-center gap-2">
      <span className="tabular">{s.code}</span>
      <StatusBadge value={s.status} labels={studentStatusLabels} tones={studentStatusTones} />
      {staff && totalBalance > 0 ? <Badge tone="red">Үлдэгдэл {formatMNT(totalBalance)}</Badge> : null}
    </span>
  );
  const actions = (
    <>
      {manager ? (
        <Suspense>
          <EnrollButton studentId={s.id} enrolledGroupIds={enrollments.map((e) => e.groups?.id ?? "")} />
        </Suspense>
      ) : null}
      {admit ? (
        <Link href={`/students/${s.id}/edit`} className={buttonClasses({ variant: "secondary" })}>
          Засах
        </Link>
      ) : null}
      {isStaff(user.role) ? (
        <Link href={`/finance/payments/new?student=${s.id}`} className={buttonClasses()}>
          Төлбөр бүртгэх
        </Link>
      ) : null}
    </>
  );

  const profile = (
    <Panel title="Хувийн мэдээлэл">
      <dl
        className={cn(
          "grid gap-x-4 gap-y-2.5 text-[14px]",
          variant === "modal" ? "grid-cols-[auto_1fr] sm:grid-cols-[auto_1fr_auto_1fr]" : "grid-cols-[auto_1fr]",
        )}
      >
        <Info label="Утас">{s.phone}</Info>
        <Info label="Имэйл">{s.email}</Info>
        <Info label="Асран хамгаалагч">{s.guardian_name ? `${s.guardian_name}, ${s.guardian_phone ?? ""}` : null}</Info>
        <Info label="Хүйс">{s.gender === "male" ? "Эрэгтэй" : s.gender === "female" ? "Эмэгтэй" : null}</Info>
        <Info label="Нас">{ageOf(s)}</Info>
        <Info label="Төрсөн огноо">{s.birth_date ? formatDate(s.birth_date) : null}</Info>
        <Info label="Түвшин">{s.level ? levelLabels[s.level] : null}</Info>
        <Info label="Зорилтот оноо">{s.target_score}</Info>
        <Info label="Мэдсэн суваг">{s.source ? leadSourceLabels[s.source] : null}</Info>
        <Info label="Бүртгэсэн">{formatDate(s.created_at)}</Info>
      </dl>
      {s.notes ? <p className="mt-4 border-t border-line pt-3 text-[13px] whitespace-pre-line text-ink-muted">{s.notes}</p> : null}
    </Panel>
  );

  const classes = (
    <Panel title="Ангиуд" description="Элссэн бүх анги, ирц, төлбөрийн байдал" bodyClassName="p-0">
      {enrollments.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Анги</TH>
              <TH>Хугацаа</TH>
              <TH>Төлөв</TH>
              <TH className="text-right">Ирц</TH>
              {staff ? <TH className="text-right">Үлдэгдэл</TH> : null}
              {manager ? <TH /> : null}
            </TR>
          </THead>
          <TBody>
            {enrollments.map((e) => (
              <TR key={e.id}>
                <TD>
                  <Link href={`/groups/${e.groups?.id}`} className="font-medium hover:text-accent">
                    {e.groups?.code}
                  </Link>
                  <span className="block text-xs text-ink-muted">
                    {e.groups?.courses ? programLabels[e.groups.courses.program] : ""}
                    {e.groups?.teachers ? `, ${e.groups.teachers.full_name}` : ""}
                  </span>
                </TD>
                <TD className="tabular text-[13px] text-ink-muted">
                  {formatDate(e.groups?.start_date)} – {formatDate(e.groups?.end_date)}
                </TD>
                <TD>
                  <StatusBadge value={e.status} labels={enrollmentStatusLabels} tones={enrollmentStatusTones} />
                </TD>
                <TD className="tabular text-right">
                  {e.attendance?.total ? formatPercent((e.attendance.attended / e.attendance.total) * 100, 0) : "—"}
                  {e.attendance?.total ? <span className="block text-xs text-ink-muted">{e.attendance.total} хичээл</span> : null}
                </TD>
                {staff ? (
                  <TD className={cn("tabular text-right", (e.balance?.balance ?? 0) > 0 ? "font-medium text-negative" : "text-positive")}>
                    {(e.balance?.balance ?? 0) > 0 ? formatMNT(e.balance?.balance) : "Төлөгдсөн"}
                    <span className="block text-xs font-normal text-ink-muted">
                      {formatMNT(e.balance?.due ?? e.tuition - e.discount)}
                      {e.discount ? `, −${formatMNT(e.discount)}` : ""}
                    </span>
                  </TD>
                ) : null}
                {manager ? (
                  <TD className="text-right">
                    {e.status === "active" ? (
                      <form action={setEnrollmentStatus.bind(null, e.id, "dropped")}>
                        <button type="submit" className={buttonClasses({ variant: "ghost", size: "sm" })}>
                          Гарсан
                        </button>
                      </form>
                    ) : null}
                  </TD>
                ) : null}
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Ангид элсээгүй байна">{manager ? "“Ангид элсүүлэх” товчоор анги сонгоно уу." : null}</EmptyState>
      )}
    </Panel>
  );

  // Results and the register belong to the teaching side; the information officer's role does not read them (RLS).
  const results = teaching ? (
    <Panel
      title="Шалгалтын дүн"
      description={mockType ? `${examLabels[mockType]} онооны өсөлт` : "Түвшин тогтоох болон mock шалгалтууд"}
      actions={
        !hasRole(user.role, TEACHING) ? null : (
          <DialogButton label="Дүн нэмэх" title="Шалгалтын дүн нэмэх" description={`${s.last_name} ${s.first_name}`} variant="link" size="md">
            <ActionForm action={addExamResult.bind(null, s.id)} submitLabel="Дүн хадгалах">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Шалгалт" htmlFor="exam">
                  <Select id="exam" name="exam" defaultValue={mockType ?? "placement"}>
                    {options(examLabels).map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Огноо" htmlFor="taken_on">
                  <Input id="taken_on" name="taken_on" type="date" defaultValue={ubToday()} required />
                </Field>
                <Field label="Нийт оноо" htmlFor="overall">
                  <Input id="overall" name="overall" type="number" step="0.5" min="0" required />
                </Field>
                {(
                  [
                    ["listening", "Listening"],
                    ["reading", "Reading"],
                    ["writing", "Writing"],
                    ["speaking", "Speaking"],
                  ] as const
                ).map(([name, label]) => (
                  <Field key={name} label={label} htmlFor={name}>
                    <Input id={name} name={name} type="number" step="0.5" min="0" />
                  </Field>
                ))}
              </div>
            </ActionForm>
          </DialogButton>
        )
      }
    >
      {mocks.length > 1 ? (
        <TrendChart data={mocks} xKey="taken_on" format="score" height={200} series={[{ key: "overall", label: "Нийт оноо", color: SERIES_COLORS[0] }]} />
      ) : null}
      {exams.length ? (
        <div className="-mx-6 mt-2">
          <Table>
            <THead>
              <TR>
                <TH>Огноо</TH>
                <TH>Шалгалт</TH>
                <TH className="text-right">Нийт</TH>
                <TH className="text-right">L</TH>
                <TH className="text-right">R</TH>
                <TH className="text-right">W</TH>
                <TH className="text-right">S</TH>
              </TR>
            </THead>
            <TBody>
              {exams.toReversed().map((e) => (
                <TR key={e.id}>
                  <TD className="tabular">{formatDate(e.taken_on)}</TD>
                  <TD>{examLabels[e.exam]}</TD>
                  <TD className="tabular text-right font-medium">{formatNumber(e.overall, e.overall % 1 ? 1 : 0)}</TD>
                  {(["listening", "reading", "writing", "speaking"] as const).map((k) => (
                    <TD key={k} className="tabular text-right text-ink-muted">
                      {e[k] ?? "—"}
                    </TD>
                  ))}
                </TR>
              ))}
            </TBody>
          </Table>
        </div>
      ) : (
        <p className="text-[13px] text-ink-muted">Шалгалтын дүн бүртгэгдээгүй байна.</p>
      )}
    </Panel>
  ) : null;

  const paymentHistory = staff ? (
    <Panel title="Төлбөрийн түүх" bodyClassName="p-0">
      {payments.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Огноо</TH>
              <TH>Баримт</TH>
              <TH>Анги</TH>
              <TH>Хэлбэр</TH>
              <TH className="text-right">Дүн</TH>
            </TR>
          </THead>
          <TBody>
            {payments.map((p) => (
              <TR key={p.id}>
                <TD className="tabular">{formatDate(p.paid_on)}</TD>
                <TD className="tabular text-ink-muted">{p.receipt_no}</TD>
                <TD>{p.enrollments?.groups?.code}</TD>
                <TD>{paymentMethodLabels[p.method]}</TD>
                <TD className="tabular text-right font-medium">{formatMNT(p.amount)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Төлбөр бүртгэгдээгүй байна" />
      )}
    </Panel>
  ) : null;

  const portal = staff ? (
    <Suspense fallback={null}>
      <PortalAccess studentId={s.id} studentEmail={s.email} user={user} />
    </Suspense>
  ) : null;

  if (variant === "modal") {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-ink-muted">
          {badges}
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
        {profile}
        {portal}
        {classes}
        {results}
        {paymentHistory}
      </div>
    );
  }

  return (
    <>
      <PageHeader title={`${s.last_name} ${s.first_name}`} description={badges} actions={actions} />
      <div className="grid gap-6 xl:grid-cols-[340px_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          {profile}
          {portal}
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          {classes}
          {results}
          {paymentHistory}
        </div>
      </div>
    </>
  );
}

/** Years old today: from the birth date the office has, or the age the student gave. */
function ageOf(s: { birth_date: string | null; birth_year: number | null }) {
  const today = ubToday();
  if (!s.birth_date) return s.birth_year ? Number(today.slice(0, 4)) - s.birth_year : null;
  return Number(today.slice(0, 4)) - Number(s.birth_date.slice(0, 4)) - (today.slice(5) < s.birth_date.slice(5) ? 1 : 0);
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-ink-muted">{label}</dt>
      <dd className="min-w-0 text-ink">{children === null || children === undefined || children === "" ? "—" : children}</dd>
    </>
  );
}

async function EnrollButton({ studentId, enrolledGroupIds }: { studentId: string; enrolledGroupIds: string[] }) {
  const groups = (await getOpenGroups()).filter((g) => !enrolledGroupIds.includes(g.id ?? ""));
  return (
    <DialogButton label="Ангид элсүүлэх" title="Ангид элсүүлэх" description="Хичээллэж буй болон элсэлт авч буй ангиуд" variant="secondary">
      <ActionForm action={enrollStudent.bind(null, studentId)} submitLabel="Элсүүлэх">
        <Field label="Анги" htmlFor="group_id">
          <Select id="group_id" name="group_id" required defaultValue="">
            <option value="" disabled>
              Анги сонгох
            </option>
            {groups.map((g) => (
              <option key={g.id} value={g.id ?? ""}>
                {g.code} ({g.enrolled}/{g.capacity}), {formatMNT(g.price)}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Төлбөр" htmlFor="tuition" hint="Хоосон бол хөтөлбөрийн үнэ">
            <Input id="tuition" name="tuition" type="number" min="0" step="1" />
          </Field>
          <Field label="Хөнгөлөлт" htmlFor="discount">
            <Input id="discount" name="discount" type="number" min="0" step="1" defaultValue={0} />
          </Field>
        </div>
      </ActionForm>
    </DialogButton>
  );
}

export async function NewStudentView() {
  await requireRole(ADMISSIONS);
  return (
    <ActionForm action={createStudent} submitLabel="Бүртгэх" footerClassName="border-t border-line pt-4">
      <StudentFields />
    </ActionForm>
  );
}

export async function EditStudentView({ id }: { id: string }) {
  const [, data] = await withRole(ADMISSIONS, getStudent(id));
  if (!data) notFound();
  return (
    <ActionForm action={updateStudent.bind(null, id)} submitLabel="Хадгалах" footerClassName="border-t border-line pt-4">
      <StudentFields student={data.student} />
    </ActionForm>
  );
}
