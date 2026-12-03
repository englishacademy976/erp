import { Constants, formatDate, formatTime, groupStatusLabels, groupStatusTones, options, programLabels, weekdayShort, type Enums } from "@eam/db";
import { buttonClasses, EmptyState, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FilterBar } from "@/components/filter-bar";
import { FillMeter } from "@/components/fill-meter";
import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/status-badge";
import { isManager, requireUser } from "@/lib/auth";
import { listGroups } from "@/lib/data/groups";
import { param, type SearchParams } from "@/lib/data/util";

export const metadata: Metadata = { title: "Ангиуд" };

export default function GroupsPage({ searchParams }: PageProps<"/groups">) {
  return (
    <>
      <PageHeader
        title="Ангиуд"
        description="Хичээллэж буй болон элсэлт авч буй ангиуд. Дууссан ангийг төлвөөр шүүж харна."
        actions={
          <Suspense fallback={null}>
            <NewGroupButton />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-[560px] rounded-[10px]" />}>
        <GroupsList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewGroupButton() {
  const user = await requireUser();
  if (!isManager(user.role)) return null;
  return (
    <Link href="/groups/new" className={buttonClasses()}>
      Анги нээх
    </Link>
  );
}

async function GroupsList({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params, user] = await Promise.all([searchParams, requireUser()]);
  if (user.role === "teacher") redirect("/teacher/classes");
  const E = Constants.public.Enums;
  const statusParam = param(params, "status");
  const programParam = param(params, "program");
  const status =
    statusParam === "all" || (E.group_status as readonly string[]).includes(statusParam ?? "") ? (statusParam as Enums<"group_status"> | "all") : undefined;
  const program = (E.program_type as readonly string[]).includes(programParam ?? "") ? (programParam as Enums<"program_type">) : undefined;
  const q = param(params, "q");
  const groups = await listGroups({ q, status, program });

  return (
    <Panel bodyClassName="p-0">
      <div className="border-b border-line px-5 py-3">
        <FilterBar
          action="/groups"
          q={q}
          placeholder="Код, хөтөлбөр, багш"
          selects={[
            {
              name: "status",
              label: "Төлөв",
              emptyLabel: "Хичээллэж буй ба элсэлт",
              value: status,
              options: [...options(groupStatusLabels), { value: "all", label: "Бүх төлөв" }],
            },
            { name: "program", label: "Хөтөлбөр", value: program, options: options(programLabels) },
          ]}
        />
      </div>
      {groups.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Анги</TH>
              <TH>Багш</TH>
              <TH>Хуваарь</TH>
              <TH>Хугацаа</TH>
              <TH>Дүүргэлт</TH>
              <TH>Төлөв</TH>
            </TR>
          </THead>
          <TBody>
            {groups.map((g) => (
              <TR key={g.id}>
                <TD>
                  <Link href={`/groups/${g.id}`} className="font-medium hover:underline">
                    {g.code}
                  </Link>
                  <span className="block max-w-64 truncate text-xs text-ink-muted">{g.course_name}</span>
                </TD>
                <TD>
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: g.teacher_color ?? "#c8cfda" }} />
                    {g.teacher_name ?? "Томилоогүй"}
                  </span>
                </TD>
                <TD className="text-[13px] whitespace-nowrap">
                  {(g.weekdays ?? []).map((d) => weekdayShort[d]).join(", ")}
                  <span className="tabular block text-xs text-ink-muted">
                    {formatTime(g.start_time)}–{formatTime(g.end_time)}, {g.room_name ?? "—"}
                  </span>
                </TD>
                <TD className="tabular text-[13px] whitespace-nowrap text-ink-muted">
                  {formatDate(g.start_date)}
                  <span className="block">{formatDate(g.end_date)}</span>
                </TD>
                <TD className="w-40">
                  <FillMeter value={g.enrolled ?? 0} max={g.capacity ?? 1} />
                </TD>
                <TD>
                  <StatusBadge value={g.status} labels={groupStatusLabels} tones={groupStatusTones} />
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Анги олдсонгүй">Төлвийг “Бүх төлөв” болгож эсвэл хайлтаа өөрчилнө үү.</EmptyState>
      )}
    </Panel>
  );
}
