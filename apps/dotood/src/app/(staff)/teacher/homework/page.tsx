import { buttonClasses, cn, EmptyState, focusRing, Panel } from "@eam/ui";
import { ClipboardPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { HomeworkTable, NoHomework } from "@/components/teaching";
import { withRole } from "@/lib/auth";
import { getTeacherHomework, type HomeworkRow } from "@/lib/data/teaching";
import { param, type SearchParams } from "@/lib/data/util";

export const metadata: Metadata = { title: "Гэрийн даалгавар" };

export default function HomeworkPage({ searchParams }: PageProps<"/teacher/homework">) {
  return (
    <>
      <PageHeader
        title="Гэрийн даалгавар"
        description="Бүх ангидаа өгсөн даалгавар, сурагчдын илгээсэн хариу."
        actions={
          <Link href="/teacher/homework/new" className={buttonClasses({ className: "md:hidden" })}>
            <ClipboardPlus aria-hidden />
            Даалгавар өгөх
          </Link>
        }
      />
      <Suspense fallback={<BodySkeleton height={560} />}>
        <HomeworkList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

const VIEWS: { key: string; label: string; keep: (h: HomeworkRow, now: number) => boolean }[] = [
  { key: "all", label: "Бүгд", keep: () => true },
  { key: "review", label: "Шалгах", keep: (h) => h.to_review > 0 },
  { key: "open", label: "Хугацаа дуусаагүй", keep: (h, now) => Date.parse(h.due_at) > now },
];

async function HomeworkList({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params, [, homework]] = await Promise.all([searchParams, withRole(["teacher"], getTeacherHomework())]);
  const now = new Date().getTime();
  const view = VIEWS.find((v) => v.key === param(params, "show")) ?? VIEWS[0];
  const rows = homework.filter((h) => view.keep(h, now));

  return (
    <Panel bodyClassName="p-0">
      <nav aria-label="Даалгаврын төлөв" className="flex flex-wrap gap-2 px-6 py-4">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key === "all" ? "/teacher/homework" : `/teacher/homework?show=${v.key}`}
            aria-current={v.key === view.key ? "page" : undefined}
            className={cn(
              "flex h-9 items-center gap-2 rounded-full border px-4 text-[14px] transition-colors",
              focusRing,
              v.key === view.key
                ? "border-accent bg-accent-soft font-semibold text-accent-strong"
                : "border-line-strong text-ink-muted hover:bg-sunken hover:text-ink",
            )}
          >
            {v.label}
            <span className="tabular font-normal">{homework.filter((h) => v.keep(h, now)).length}</span>
          </Link>
        ))}
      </nav>
      <HomeworkTable
        rows={rows}
        now={now}
        showClass
        empty={
          homework.length ? (
            <EmptyState title={view.key === "review" ? "Шалгах даалгавар алга" : "Ийм даалгавар алга"} />
          ) : (
            <NoHomework
              action={
                <Link href="/teacher/homework/new" className={buttonClasses()}>
                  Анхны даалгавраа өгөх
                </Link>
              }
            />
          )
        }
      />
    </Panel>
  );
}
