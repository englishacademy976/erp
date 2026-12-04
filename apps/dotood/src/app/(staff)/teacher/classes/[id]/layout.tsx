import { formatTime, weekdayShort } from "@eam/db";
import { buttonClasses } from "@eam/ui";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { updateClass } from "@/app/(staff)/groups/actions";
import { ActionForm } from "@/components/action-form";
import { ClassFields } from "@/components/class-fields";
import { ClassTabs } from "@/components/class-tabs";
import { DialogButton } from "@/components/dialog";
import { PageHeader } from "@/components/page-header";
import { withRole } from "@/lib/auth";
import { getClass, isOwnClass } from "@/lib/data/teaching";

/** One class: its name and timetable (its own teacher and the office change them), then a section per tab. */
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
          <>
            {own ? (
              <DialogButton label="Анги засах" title={g.code ?? "Анги"} description="Цаашдын хичээлүүд шинэ цагтаа шилжинэ." variant="secondary">
                <ActionForm action={updateClass.bind(null, id)} submitLabel="Хадгалах">
                  <ClassFields code={g.code ?? ""} weekdays={g.weekdays ?? []} start={g.start_time ?? "18:00"} end={g.end_time ?? "19:30"} />
                </ActionForm>
              </DialogButton>
            ) : null}
            <Link href={`/teacher/homework/new?class=${id}`} className={buttonClasses()}>
              Даалгавар өгөх
            </Link>
          </>
        }
      />
      <ClassTabs classId={id} own={own} />
    </>
  );
}
