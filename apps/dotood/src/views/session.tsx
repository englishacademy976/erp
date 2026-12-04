import {
  attendanceLabels,
  attendanceTones,
  formatDayMonth,
  formatTime,
  programLabels,
  sessionStatusLabels,
  sessionStatusTones,
  ubParts,
  weekdayLabels,
} from "@eam/db";
import { buttonClasses, EmptyState, Field, Panel, Select } from "@eam/ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { AttendanceSheet } from "@/components/attendance-sheet";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { hasRole, isManager, maySee, requireUser, TEACHING } from "@/lib/auth";
import { getSession } from "@/lib/data/groups";
import { saveAttendance, setSessionStatus, setSessionTeacher } from "@/app/(staff)/sessions/actions";
import type { ViewVariant } from "./student";

export async function SessionTitle({ id }: { id: string }) {
  const data = await getSession(id);
  return data ? `${data.session.groups?.code ?? "Хичээл"}, ${formatDayMonth(data.session.starts_at)}` : "Хичээл";
}

/** One lesson: when and where, who taught it, and the register. */
export async function SessionView({ id, variant }: { id: string; variant: ViewVariant }) {
  const [user, data] = await Promise.all([requireUser(), getSession(id)]);
  if (!data) notFound();
  const { session: s, covered, students, marks, teachers, started } = data;
  const manager = isManager(user.role);
  const initial = Object.fromEntries([...marks.entries()].map(([k, v]) => [k, v.status]));

  const when = (
    <span className="flex flex-wrap items-center gap-2">
      {weekdayLabels[ubParts(s.starts_at).weekday]}, {formatTime(s.starts_at)}–{formatTime(s.ends_at)}
      <StatusBadge value={s.status} labels={sessionStatusLabels} tones={sessionStatusTones} />
    </span>
  );

  const actions = (
    <>
      <Link href={`/groups/${s.groups?.id}`} className={buttonClasses({ variant: "secondary", size: variant === "modal" ? "sm" : "md" })}>
        Анги руу
      </Link>
      {manager ? (
        <DialogButton
          label="Орлон багш"
          title="Орлон багш"
          description="Энэ хичээлийг өөр багш заасан бол сонгоно. Цаг нь тэр багшид тооцогдоно."
          variant="secondary"
          buttonSize={variant === "modal" ? "sm" : "md"}
          size="sm"
        >
          <ActionForm action={setSessionTeacher.bind(null, s.id)} submitLabel="Хадгалах">
            <Field label="Багш" htmlFor="teacher_id">
              <Select id="teacher_id" name="teacher_id" defaultValue={s.teacher_id ?? ""}>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.full_name}
                  </option>
                ))}
              </Select>
            </Field>
          </ActionForm>
        </DialogButton>
      ) : null}
      {manager ? (
        <form action={setSessionStatus.bind(null, s.id, s.status === "cancelled" ? "scheduled" : "cancelled")}>
          <button
            type="submit"
            className={buttonClasses({ variant: s.status === "cancelled" ? "secondary" : "danger", size: variant === "modal" ? "sm" : "md" })}
          >
            {s.status === "cancelled" ? "Цуцлалтыг буцаах" : "Хичээл цуцлах"}
          </button>
        </form>
      ) : null}
    </>
  );

  const facts = (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px] sm:grid-cols-[auto_1fr_auto_1fr]">
      <dt className="text-ink-muted">Хөтөлбөр</dt>
      <dd>{s.groups?.courses ? programLabels[s.groups.courses.program] : "—"}</dd>
      <dt className="text-ink-muted">Багш</dt>
      <dd>
        {s.teachers?.full_name ?? "—"}
        {covered ? <span className="ml-1 text-xs text-warning">(орлон)</span> : null}
      </dd>
    </dl>
  );

  const register = !maySee(user.role, TEACHING) ? (
    <p className="text-[14px] text-ink-muted">{students.length} суралцагч бүртгэлтэй. Ирцийг багш болон сургалтын алба бүртгэнэ.</p>
  ) : s.status === "cancelled" ? (
    <p className="text-[14px] text-ink-muted">Цуцлагдсан хичээлд ирц бүртгэхгүй.</p>
  ) : students.length && !hasRole(user.role, TEACHING) ? (
    <ul className="divide-y divide-line rounded-md border border-line">
      {students.map((student) => {
        const mark = marks.get(student.id);
        return (
          <li key={student.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[14px]">
            <Link href={`/students/${student.id}`} className="font-medium text-ink hover:underline">
              {student.last_name} {student.first_name}
            </Link>
            {mark ? (
              <StatusBadge value={mark.status} labels={attendanceLabels} tones={attendanceTones} />
            ) : (
              <span className="text-[13px] text-ink-muted">Бүртгээгүй</span>
            )}
          </li>
        );
      })}
    </ul>
  ) : students.length ? (
    <>
      <p className="mb-4 text-[13px] text-ink-muted">
        {started ? `${students.length} суралцагч. Хадгалахад хичээл “орсон” төлөвт шилжинэ.` : "Хичээл хараахан эхлээгүй. Урьдчилан бөглөж болно."}
      </p>
      <AttendanceSheet action={saveAttendance.bind(null, s.id)} students={students} initial={initial} topic={s.topic} alreadySaved={marks.size > 0} />
    </>
  ) : (
    <EmptyState title="Энэ ангид суралцагч алга" />
  );

  if (variant === "modal") {
    return (
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 text-[13px] text-ink-muted">
          {when}
          <div className="flex flex-wrap gap-2">{actions}</div>
        </div>
        <div className="rounded-xl border border-line px-5 py-4">{facts}</div>
        <div>{register}</div>
      </div>
    );
  }

  return (
    <>
      <PageHeader title={`${s.groups?.code ?? "Хичээл"}, ${formatDayMonth(s.starts_at)}`} description={when} actions={actions} />
      <div className="flex max-w-4xl flex-col gap-6">
        <Panel>{facts}</Panel>
        <Panel title="Ирц">{register}</Panel>
      </div>
    </>
  );
}
