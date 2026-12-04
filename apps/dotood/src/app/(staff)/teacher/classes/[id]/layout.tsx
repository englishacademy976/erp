import { formatTime, weekdayShort } from "@eam/db";
import { buttonClasses } from "@eam/ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ClassTabs } from "@/components/class-tabs";
import { PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getClass, isOwnClass } from "@/lib/data/teaching";

/** One class: its name and timetable (set by the training office), then a section per tab. */
export default function ClassLayout({ children, params }: LayoutProps<"/teacher/classes/[id]">) {
  return (
    <>
      <Suspense fallback={<PageHeader title="Анги" />}>
        <ClassHeader params={params} />
      </Suspense>
      {children}
    </>
  );
}

async function ClassHeader({ params }: { params: LayoutProps<"/teacher/classes/[id]">["params"] }) {
  const { id } = await params;
  const [, [g, own]] = await withRole(["teacher"], Promise.all([getClass(id), isOwnClass(id)]));
  if (!g) notFound();
  const days = (g.weekdays ?? []).map((d) => weekdayShort[d]).join(", ");
  return (
    <>
      <PageHeader
        title={g.code}
        description={`${g.course_name}. ${days} ${formatTime(g.start_time)}–${formatTime(g.end_time)}${g.room_name ? `, ${g.room_name}` : ""}`}
        actions={
          <Link href={`/teacher/homework/new?class=${id}`} className={buttonClasses({ variant: "secondary" })}>
            Энэ ангид даалгавар өгөх
          </Link>
        }
      />
      <ClassTabs classId={id} own={own} />
    </>
  );
}
