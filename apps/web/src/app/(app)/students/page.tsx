import { Constants, formatDate, formatMNT, levelLabels, options, programLabels, studentStatusLabels, studentStatusTones, type Enums } from "@eam/db";
import { buttonClasses, EmptyState, Panel, Skeleton, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FilterBar } from "@/components/filter-bar";
import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { StatusBadge } from "@/components/status-badge";
import { isManager, isStaff, requireUser } from "@/lib/auth";
import { listStudents } from "@/lib/data/students";
import { param, type SearchParams } from "@/lib/data/util";

export const metadata: Metadata = { title: "Суралцагчид" };

const oneOf = <T extends string>(values: readonly T[], value: string | undefined) =>
  (values as readonly string[]).includes(value ?? "") ? (value as T) : undefined;

export default function StudentsPage({ searchParams }: PageProps<"/students">) {
  return (
    <>
      <PageHeader
        title="Суралцагчид"
        description="Бүх суралцагч, одоо суралцаж буй анги, төлбөрийн үлдэгдэл."
        actions={
          <Suspense fallback={null}>
            <NewStudentButton />
          </Suspense>
        }
      />
      <Suspense fallback={<Skeleton className="h-[560px] rounded-[10px]" />}>
        <StudentsList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewStudentButton() {
  const user = await requireUser();
  if (!isManager(user.role)) return null;
  return (
    <Link href="/students/new" className={buttonClasses()}>
      Суралцагч бүртгэх
    </Link>
  );
}

async function StudentsList({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams;
  const E = Constants.public.Enums;
  const filters = {
    q: param(params, "q"),
    status: oneOf<Enums<"student_status">>(E.student_status, param(params, "status")),
    level: oneOf<Enums<"cefr_level">>(E.cefr_level, param(params, "level")),
    program: oneOf<Enums<"program_type">>(E.program_type, param(params, "program")),
    page: Number(param(params, "page") ?? 1) || 1,
  };
  // The list query does not wait for the role check: RLS already limits the rows, the role only decides the columns.
  const [user, { students, total }] = await Promise.all([requireUser(), listStudents(filters)]);
  const showBalance = isStaff(user.role);

  return (
    <Panel bodyClassName="p-0">
      <div className="border-b border-line px-5 py-3">
        <FilterBar
          action="/students"
          q={filters.q}
          placeholder="Нэр, утас, код"
          selects={[
            { name: "status", label: "Төлөв", value: filters.status, options: options(studentStatusLabels) },
            { name: "program", label: "Хөтөлбөр", value: filters.program, options: options(programLabels) },
            { name: "level", label: "Түвшин", value: filters.level, options: options(levelLabels) },
          ]}
        />
      </div>
      {students.length ? (
        <Table>
          <THead>
            <TR>
              <TH>Код</TH>
              <TH>Овог нэр</TH>
              <TH>Утас</TH>
              <TH>Түвшин</TH>
              <TH>Одоогийн анги</TH>
              <TH>Төлөв</TH>
              {showBalance ? <TH className="text-right">Үлдэгдэл</TH> : null}
              <TH className="text-right">Бүртгэсэн</TH>
            </TR>
          </THead>
          <TBody>
            {students.map((s) => (
              <TR key={s.id} className="hover:bg-paper/60">
                <TD className="tabular text-ink-muted">{s.code}</TD>
                <TD>
                  <Link href={`/students/${s.id}`} className="font-medium text-ink hover:underline">
                    {s.last_name} {s.first_name}
                  </Link>
                </TD>
                <TD className="tabular">{s.phone ?? "—"}</TD>
                <TD>{s.level ? levelLabels[s.level].split(" ")[0] : "—"}</TD>
                <TD className="max-w-56 truncate text-ink-muted">{s.active_groups?.join(", ") || "—"}</TD>
                <TD>
                  <StatusBadge value={s.status} labels={studentStatusLabels} tones={studentStatusTones} />
                </TD>
                {showBalance ? (
                  <TD className={`tabular text-right ${(s.balance ?? 0) > 0 ? "font-medium text-negative" : "text-ink-muted"}`}>
                    {(s.balance ?? 0) > 0 ? formatMNT(s.balance) : "—"}
                  </TD>
                ) : null}
                <TD className="tabular text-right text-ink-muted">{formatDate(s.created_at)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="Суралцагч олдсонгүй">Шүүлтүүрээ өөрчилж эсвэл цэвэрлээд дахин хайна уу.</EmptyState>
      )}
      <Pagination
        page={filters.page}
        total={total}
        basePath="/students"
        params={{ q: filters.q, status: filters.status, level: filters.level, program: filters.program }}
      />
    </Panel>
  );
}
