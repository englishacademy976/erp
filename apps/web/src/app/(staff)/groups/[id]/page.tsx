import {
  enrollmentStatusLabels,
  enrollmentStatusTones,
  formatDate,
  formatDayMonth,
  formatMNT,
  formatPercent,
  formatTime,
  groupStatusLabels,
  groupStatusTones,
  levelLabels,
  options,
  programLabels,
  sessionStatusLabels,
  sessionStatusTones,
  weekdayLabels,
} from "@eam/db";
import { buttonClasses, EmptyState, Field, Input, Panel, Select, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { DialogButton } from "@/components/dialog";
import { FillMeter } from "@/components/fill-meter";
import { PageHeader } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { StatusBadge } from "@/components/status-badge";
import { isManager, isStaff, requireUser } from "@/lib/auth";
import { getGroup, getGroupFormOptions } from "@/lib/data/groups";
import { updateGroupDetails } from "../actions";
import { awardXp } from "../xp-actions";
import { createClient } from "@eam/server/supabase";

export const metadata: Metadata = { title: "Анги" };

export default function GroupPage({ params }: PageProps<"/groups/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="h-[640px] rounded-[10px]" />}>
      <GroupDetail params={params} />
    </Suspense>
  );
}

async function GroupDetail({ params }: { params: Promise<{ id: string }> }) {
  const [user, { id }] = await Promise.all([requireUser(), params]);
  const data = await getGroup(id);
  if (!data) notFound();
  const { group: g, roster, sessions, markedSessions, now } = data;
  const staff = isStaff(user.role);
  const manager = isManager(user.role);
  // XP per student (RLS: the office and this class's teacher). The group's teacher and the office can give awards.
  const studentIds = roster.map((r) => r.students?.id).filter((v): v is string => Boolean(v));
  const supabase = await createClient();
  const xpRows = studentIds.length ? ((await supabase.from("student_xp").select("student_id, xp, level").in("student_id", studentIds)).data ?? []) : [];
  const xpByStudent = new Map(xpRows.map((x) => [x.student_id, x]));
  const canAward = manager || (user.role === "teacher" && Boolean(user.teacherId) && user.teacherId === g.teacher_id);

  const taught = sessions.filter((s) => s.status !== "cancelled" && new Date(s.ends_at).getTime() <= now);
  const upcoming = sessions.filter((s) => s.status !== "cancelled" && new Date(s.ends_at).getTime() > now);
  const unmarked = taught.filter((s) => !markedSessions.has(s.id));
  const active = roster.filter((r) => r.status === "active");
  const attendance = roster.reduce((acc, r) => ({ total: acc.total + (r.attendance?.total ?? 0), attended: acc.attended + (r.attendance?.attended ?? 0) }), {
    total: 0,
    attended: 0,
  });
  const outstanding = roster.reduce((sum, r) => sum + Math.max(r.balance?.balance ?? 0, 0), 0);

  return (
    <>
      <PageHeader
        title={g.code}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {g.course_name}
            <StatusBadge value={g.status} labels={groupStatusLabels} tones={groupStatusTones} />
          </span>
        }
        actions={
          manager ? (
            <>
              <DialogButton
                label="Ангийн тохиргоо"
                title={`${g.code} тохиргоо`}
                description="Багш эсвэл танхим солиход ирээдүйн хичээлүүдэд мөн шилжинэ."
                variant="secondary"
                size="md"
              >
                <Suspense fallback={<Skeleton className="h-64 rounded-xl" />}>
                  <GroupSettings groupId={g.id ?? id} teacherId={g.teacher_id} roomId={g.room_id} capacity={g.capacity ?? 12} status={g.status ?? "planned"} />
                </Suspense>
              </DialogButton>
              <Link href="/students/new" className={buttonClasses()}>
                Шинэ суралцагч
              </Link>
            </>
          ) : null
        }
      />

      <StatStrip
        className="mb-6 xl:grid-cols-5"
        stats={[
          {
            label: "Багш",
            value: <span className="text-base">{g.teacher_name ?? "Томилоогүй"}</span>,
            note: g.program ? programLabels[g.program] : undefined,
          },
          {
            label: "Хуваарь",
            value: (
              <span className="tabular text-base">
                {formatTime(g.start_time)}–{formatTime(g.end_time)}
              </span>
            ),
            note: `${(g.weekdays ?? []).map((d) => weekdayLabels[d]).join(", ")}, ${g.room_name ?? "танхимгүй"}`,
          },
          { label: "Хугацаа", value: <span className="tabular text-base">{formatDate(g.start_date)}</span>, note: `${formatDate(g.end_date)} хүртэл` },
          { label: "Хичээл", value: `${taught.length}/${sessions.filter((s) => s.status !== "cancelled").length}`, note: `${upcoming.length} үлдсэн` },
          {
            label: "Ирц",
            value: attendance.total ? formatPercent((attendance.attended / attendance.total) * 100) : "—",
            note: unmarked.length ? `${unmarked.length} хичээлийн ирц бүртгээгүй` : "Бүх ирц бүртгэгдсэн",
            tone: unmarked.length ? "negative" : "neutral",
          },
        ]}
      />

      <div className="grid gap-6">
        <div className="flex min-w-0 flex-col gap-6">
          <Panel
            title="Суралцагчид"
            description={
              <span className="flex items-center gap-3">
                <span className="w-40">
                  <FillMeter value={active.length} max={g.capacity ?? 1} />
                </span>
                {staff && outstanding > 0 ? <span className="text-negative">Нийт авлага {formatMNT(outstanding)}</span> : null}
              </span>
            }
            bodyClassName="p-0"
          >
            {roster.length ? (
              <Table>
                <THead>
                  <TR>
                    <TH>Суралцагч</TH>
                    <TH>Түвшин</TH>
                    <TH>Төлөв</TH>
                    <TH className="text-right">Ирц</TH>
                    <TH className="text-right">XP</TH>
                    {staff ? <TH className="text-right">Үлдэгдэл</TH> : null}
                  </TR>
                </THead>
                <TBody>
                  {roster.map((r) => (
                    <TR key={r.id}>
                      <TD>
                        <Link href={`/students/${r.students?.id}`} className="font-medium hover:underline">
                          {r.students?.last_name} {r.students?.first_name}
                        </Link>
                        <span className="tabular block text-xs text-ink-muted">{r.students?.phone ?? r.students?.code}</span>
                      </TD>
                      <TD className="text-[13px]">{r.students?.level ? levelLabels[r.students.level].split(" ")[0] : "—"}</TD>
                      <TD>
                        <StatusBadge value={r.status} labels={enrollmentStatusLabels} tones={enrollmentStatusTones} />
                      </TD>
                      <TD className="tabular text-right">{r.attendance?.total ? formatPercent((r.attendance.attended / r.attendance.total) * 100, 0) : "—"}</TD>
                      <TD className="text-right">
                        <span className="tabular">{xpByStudent.get(r.students?.id ?? "")?.xp ?? 0}</span>
                        {canAward && r.status === "active" && r.students?.id ? (
                          <DialogButton
                            label="+ XP"
                            title={`XP өгөх: ${r.students.last_name} ${r.students.first_name}`}
                            description="Нэг удаад 1-20 XP, өдөрт нэг сурагчид 50 хүртэл. Сурагч порталдаа шалтгааныг харна."
                            variant="link"
                            size="sm"
                            triggerClassName="ml-2 cursor-pointer text-[13px] font-medium text-accent hover:text-accent-strong"
                          >
                            <ActionForm action={awardXp.bind(null, r.students.id)} submitLabel="XP өгөх">
                              <Field label="Оноо" htmlFor={`xp-${r.id}`}>
                                <Select id={`xp-${r.id}`} name="points" defaultValue="10">
                                  {[5, 10, 15, 20].map((n) => (
                                    <option key={n} value={n}>
                                      +{n} XP
                                    </option>
                                  ))}
                                </Select>
                              </Field>
                              <Field label="Юуны төлөө" htmlFor={`xp-note-${r.id}`}>
                                <Input
                                  id={`xp-note-${r.id}`}
                                  name="note"
                                  required
                                  minLength={2}
                                  maxLength={200}
                                  placeholder="ж: Ярианы дасгалд идэвхтэй оролцсон"
                                />
                              </Field>
                            </ActionForm>
                          </DialogButton>
                        ) : null}
                      </TD>
                      {staff ? (
                        <TD className={`tabular text-right ${(r.balance?.balance ?? 0) > 0 ? "font-medium text-negative" : "text-ink-muted"}`}>
                          {(r.balance?.balance ?? 0) > 0 ? formatMNT(r.balance?.balance) : "—"}
                        </TD>
                      ) : null}
                    </TR>
                  ))}
                </TBody>
              </Table>
            ) : (
              <EmptyState title="Суралцагч элсээгүй байна">Суралцагчийн хуудаснаас “Ангид элсүүлэх” хэсгээр нэмнэ.</EmptyState>
            )}
          </Panel>

          <Panel title="Хичээлийн хуанли" description="Хичээл дээр дарж ирц бүртгэнэ" bodyClassName="p-0">
            <div className="max-h-[520px] overflow-y-auto">
              <Table>
                <THead className="sticky top-0 bg-surface">
                  <TR>
                    <TH>Огноо</TH>
                    <TH>Цаг</TH>
                    <TH>Сэдэв</TH>
                    <TH>Багш</TH>
                    <TH>Төлөв</TH>
                  </TR>
                </THead>
                <TBody>
                  {sessions.map((s) => {
                    const past = new Date(s.ends_at).getTime() <= now;
                    const needsMarking = past && s.status !== "cancelled" && !markedSessions.has(s.id);
                    return (
                      <TR key={s.id} className={past ? "" : "bg-paper/40"}>
                        <TD className="tabular whitespace-nowrap">
                          <Link href={`/sessions/${s.id}`} className="font-medium hover:underline">
                            {formatDayMonth(s.starts_at)}
                          </Link>
                        </TD>
                        <TD className="tabular text-[13px] text-ink-muted">
                          {formatTime(s.starts_at)}–{formatTime(s.ends_at)}
                        </TD>
                        <TD className="max-w-64 truncate text-[13px]">{s.topic ?? "—"}</TD>
                        <TD className="text-[13px]">
                          {s.teachers?.full_name}
                          {s.teacher_id !== g.teacher_id ? <span className="ml-1 text-xs text-warning">(орлон)</span> : null}
                        </TD>
                        <TD>
                          {needsMarking ? (
                            <Link href={`/sessions/${s.id}`} className="text-[13px] font-medium text-negative hover:underline">
                              Ирц бүртгэх
                            </Link>
                          ) : (
                            <StatusBadge value={s.status} labels={sessionStatusLabels} tones={sessionStatusTones} />
                          )}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            </div>
          </Panel>
        </div>
      </div>
    </>
  );
}

async function GroupSettings({
  groupId,
  teacherId,
  roomId,
  capacity,
  status,
}: {
  groupId: string;
  teacherId: string | null;
  roomId: string | null;
  capacity: number;
  status: string;
}) {
  const { teachers, rooms } = await getGroupFormOptions();
  return (
    <ActionForm action={updateGroupDetails.bind(null, groupId)} submitLabel="Хадгалах">
      <Field label="Багш" htmlFor="teacher_id">
        <Select id="teacher_id" name="teacher_id" defaultValue={teacherId ?? ""}>
          <option value="">Томилоогүй</option>
          {teachers.map((t) => (
            <option key={t.id} value={t.id}>
              {t.full_name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Танхим" htmlFor="room_id">
        <Select id="room_id" name="room_id" defaultValue={roomId ?? ""}>
          <option value="">Танхимгүй</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.branches?.name})
            </option>
          ))}
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Суудал" htmlFor="capacity">
          <Input id="capacity" name="capacity" type="number" min={1} max={60} defaultValue={capacity} />
        </Field>
        <Field label="Төлөв" htmlFor="status">
          <Select id="status" name="status" defaultValue={status}>
            {options(groupStatusLabels).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </ActionForm>
  );
}
