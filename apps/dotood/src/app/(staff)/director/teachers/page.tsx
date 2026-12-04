import { formatMNT, formatMNTCompact, formatNumber, ubToday } from "@eam/db";
import { linkClasses, Panel, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { SERIES_COLORS } from "@/components/charts/format";
import { BodySkeleton, PageHeader } from "@/components/page-header";
import { StatStrip } from "@/components/stat-strip";
import { withRole } from "@/lib/auth";
import { getClassWatch, getTeacherWatch, periodFor, periodParam } from "@/lib/data/director";
import type { SearchParams } from "@/lib/data/util";
import { hours } from "@/views/home";
import { ClassChip, ClassList, PeriodTabs, TeacherName } from "../parts";

export const metadata: Metadata = { title: "Багш нар" };

/** Who worked how many hours, and whose classes are slipping. */
export default function DirectorTeachersPage({ searchParams }: PageProps<"/director/teachers">) {
  return (
    <>
      <PageHeader title="Багш нар" description="Хэн хэдэн цаг ажилласан, хэний анги уналттай байна." />
      <Suspense fallback={<BodySkeleton height={720} />}>
        <Teachers searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Teachers({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [params] = await Promise.all([searchParams, connection()]);
  const period = periodFor(periodParam(params), ubToday());
  const [, [teachers, classes]] = await withRole(
    ["director"],
    Promise.all([getTeacherWatch(period.from, period.to, period.prevFrom, period.prevTo), getClassWatch()]),
  );
  const sum = (pick: (t: (typeof teachers)[number]) => number) => teachers.reduce((total, t) => total + pick(t), 0);
  const total = sum((t) => t.total);
  const before = sum((t) => t.before);
  const most = Math.max(...teachers.map((t) => t.total), 1);
  const slipping = classes.filter((c) => c.verdict === "down");
  const troubled = classes.filter((c) => c.verdict === "down" || c.verdict === "watch");

  return (
    <div className="flex flex-col gap-6">
      <PeriodTabs href="/director/teachers" period={period} />
      <StatStrip
        className="xl:grid-cols-4"
        stats={[
          { label: "Нийт ажилласан цаг", value: hours(total), note: difference(total, before) },
          { label: "Цагийн хөлс", value: formatMNTCompact(sum((t) => t.pay)), note: `${formatNumber(sum((t) => t.lessons))} хичээл орсон` },
          {
            label: "Уналттай анги",
            value: slipping.length,
            note: slipping.map((c) => c.code).join(", ") || "Бүх анги хэвийн",
            tone: slipping.length ? "negative" : "positive",
          },
          {
            label: "Ирц бүртгээгүй хичээл",
            value: sum((t) => t.unmarked),
            note: `${sum((t) => t.to_review)} даалгавар 3-аас олон хоног шалгаагүй`,
          },
        ]}
      />

      <Panel
        title="Хэн хэдэн цаг ажилласан"
        description={
          <span className="flex flex-wrap gap-x-5 gap-y-1">
            <Key color={SERIES_COLORS[0]}>Хичээл заасан</Key>
            <Key color={SERIES_COLORS[1]}>Нэмэлт ажил (бэлтгэл, хурал, орлон заалт)</Key>
          </span>
        }
        bodyClassName="p-0"
      >
        <Table>
          <THead>
            <TR>
              <TH>Багш</TH>
              <TH className="w-[34%] min-w-64">Ажилласан цаг</TH>
              <TH className="text-right">Цагийн хөлс</TH>
              <TH>Одоогийн ангиуд</TH>
              <TH>Дутуу ажил</TH>
            </TR>
          </THead>
          <TBody>
            {teachers.map((t) => {
              const undone = [
                t.unmarked ? `${t.unmarked} хичээлийн ирц` : null,
                t.to_review ? `${t.to_review} даалгавар шалгах` : null,
                t.cancelled ? `${t.cancelled} хичээл цуцалсан` : null,
              ].filter(Boolean);
              return (
                <TR key={t.id}>
                  <TD className="py-4 align-top">
                    <Link href={`/director/teachers/${t.id}`} className="font-medium whitespace-nowrap hover:underline">
                      <TeacherName name={t.name} color={t.color} />
                    </Link>
                  </TD>
                  <TD className="py-4 align-top">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="tabular text-[17px] font-bold text-ink">{hours(t.total)}</span>
                      <span className="text-[13px] text-ink-muted">{difference(t.total, t.before)}</span>
                    </span>
                    <span
                      className="mt-2 flex h-2.5 gap-0.5"
                      style={{ width: `${(t.total / most) * 100}%` }}
                      title={`${hours(t.teaching)} заасан, ${hours(t.extra)} нэмэлт`}
                    >
                      {t.teaching ? <span className="rounded-[3px]" style={{ flexGrow: t.teaching, background: SERIES_COLORS[0] }} /> : null}
                      {t.extra ? <span className="rounded-[3px]" style={{ flexGrow: t.extra, background: SERIES_COLORS[1] }} /> : null}
                    </span>
                    <span className="mt-1.5 block text-[13px] text-ink-muted">
                      {hours(t.teaching)} заасан{t.extra ? `, ${hours(t.extra)} нэмэлт` : ""}
                    </span>
                  </TD>
                  <TD className="tabular py-4 text-right align-top">{formatMNT(t.pay)}</TD>
                  <TD className="py-4 align-top">
                    <span className="flex max-w-72 flex-wrap gap-1.5">
                      {classes
                        .filter((c) => c.teacher_id === t.id)
                        .map((c) => (
                          <ClassChip key={c.group_id} item={c} />
                        ))}
                    </span>
                  </TD>
                  <TD className="py-4 align-top text-[13px] text-ink-muted">
                    {undone.length
                      ? undone.map((text) => (
                          <span key={text} className="block whitespace-nowrap">
                            {text}
                          </span>
                        ))
                      : "Байхгүй"}
                  </TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </Panel>

      <Panel
        title="Хэний анги уналттай байна"
        description="Сүүлийн 4 долоо хоногийг өмнөх 4 долоо хоногтой харьцуулсан. Шугам нь 8 долоо хоногийн ирц."
        actions={
          <Link href="/director/classes" className={linkClasses}>
            Бүх анги
          </Link>
        }
        bodyClassName="p-0"
      >
        {troubled.length ? <ClassList classes={troubled} /> : <p className="px-6 pb-6 text-[14px] text-ink-muted">Уналттай анги алга.</p>}
      </Panel>
    </div>
  );
}

function Key({ color, children }: { color: string; children: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="size-2.5 rounded-[3px]" style={{ background: color }} />
      {children}
    </span>
  );
}

/** "өмнөхөөс 12 цаг илүү" */
function difference(now: number, before: number) {
  const diff = Math.round((now - before) * 10) / 10;
  if (!before) return now ? "Өмнө нь ажиллаагүй" : "";
  return diff === 0 ? "Өмнөхтэй адил" : `Өмнөхөөс ${hours(Math.abs(diff))} ${diff > 0 ? "илүү" : "бага"}`;
}
