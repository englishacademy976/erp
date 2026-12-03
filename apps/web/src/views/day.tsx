import { formatTime, leadStageLabels, programLabels, sessionStatusLabels, sessionStatusTones } from "@eam/db";
import { Badge, EmptyState } from "@eam/ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { StatusBadge } from "@/components/status-badge";
import { TaskList } from "@/components/task-list";
import { canAdmit, requireUser } from "@/lib/auth";
import { getDaySessions, mine } from "@/lib/data/dashboard";
import { must } from "@/lib/data/util";
import { createClient } from "@eam/server/supabase";

export const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** One calendar day: its lessons, tasks due, classes starting and admissions calls to make. */
export async function DayView({ date }: { date: string }) {
  if (!isDate(date)) notFound();
  const user = await requireUser();
  const admissions = canAdmit(user.role);
  const supabase = await createClient();
  const [day, tasks, starting, followUps] = await Promise.all([
    getDaySessions(date, user.role === "teacher" ? (user.teacherId ?? undefined) : undefined),
    supabase.from("tasks").select("id, title, due_date, done").or(mine(user.id)).eq("due_date", date).order("done").order("created_at"),
    supabase.from("group_overview").select("id, code, course_name, teacher_name, enrolled, capacity").eq("start_date", date).order("code"),
    admissions
      ? supabase.from("leads").select("id, full_name, phone, stage, interest").eq("next_follow_up", date).not("stage", "in", "(enrolled,lost)")
      : Promise.resolve({ data: [], error: null }),
  ]);
  const sessions = day.sessions.filter((s) => s.status !== "cancelled" || user.role !== "teacher");

  return (
    <div className="flex flex-col gap-6">
      <Section title="Хичээлүүд" count={sessions.length}>
        {sessions.length ? (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link href={`/sessions/${s.id}`} className="flex items-center gap-4 px-4 py-3 hover:bg-paper">
                  <span aria-hidden className="h-9 w-1 shrink-0 rounded-full" style={{ background: s.teachers?.color ?? "#a1a1aa" }} />
                  <span className="tabular w-24 shrink-0 text-[14px] text-ink">
                    {formatTime(s.starts_at)}–{formatTime(s.ends_at)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-medium text-ink">{s.groups?.code}</span>
                    <span className="block truncate text-[13px] text-ink-muted">
                      {s.teachers?.full_name}, {s.rooms?.name ?? "танхимгүй"}
                    </span>
                  </span>
                  <StatusBadge value={s.status} labels={sessionStatusLabels} tones={sessionStatusTones} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="Энэ өдөр хичээл алга" className="rounded-xl border border-dashed border-line py-8" />
        )}
      </Section>

      <Section title="Даалгавар" count={must(tasks).length}>
        <TaskList tasks={must(tasks)} empty="Энэ өдрийн даалгавар алга." />
      </Section>

      {must(starting).length ? (
        <Section title="Эхлэх ангиуд" count={must(starting).length}>
          <ul className="flex flex-col gap-2">
            {must(starting).map((g) => (
              <li key={g.id}>
                <Link href={`/groups/${g.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 hover:bg-paper">
                  <span>
                    <span className="block text-[15px] font-medium">{g.code}</span>
                    <span className="block text-[13px] text-ink-muted">
                      {g.course_name}, {g.teacher_name ?? "багш томилоогүй"}
                    </span>
                  </span>
                  <span className="tabular text-[13px] text-ink-muted">
                    {g.enrolled}/{g.capacity}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}

      {admissions && must(followUps).length ? (
        <Section title="Холбогдох элсэлтийн хүсэлт" count={must(followUps).length}>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {must(followUps).map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span>
                  <span className="block text-[15px] font-medium">{l.full_name}</span>
                  <a href={`tel:${l.phone}`} className="tabular text-[13px] text-accent hover:underline">
                    {l.phone}
                  </a>
                </span>
                <span className="flex items-center gap-2">
                  {l.interest ? <Badge tone="blue">{programLabels[l.interest]}</Badge> : null}
                  <Badge>{leadStageLabels[l.stage]}</Badge>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </div>
  );
}

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2.5 flex items-baseline gap-2 text-[15px] font-semibold text-ink">
        {title}
        <span className="tabular text-[13px] font-normal text-ink-muted">{count}</span>
      </h3>
      {children}
    </section>
  );
}
