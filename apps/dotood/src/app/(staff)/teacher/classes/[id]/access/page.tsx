import { formatDateTime, fullName } from "@eam/db";
import { Badge, EmptyState, Panel } from "@eam/ui";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DialogButton } from "@/components/dialog";
import { BodySkeleton } from "@/components/page-header";
import { AddClassStudents, StudentEmail } from "@/components/class-access-forms";
import { withRole } from "@/lib/auth";
import { getClass, getClassAccess, isOwnClass } from "@/lib/data/teaching";
import { addClassStudents, setClassStudentEmail } from "./actions";

export const metadata: Metadata = { title: "Нэвтрэх эрх" };

/** The class teacher registers the students' Gmails: each then opens the student site with the Google button, in this class. */
export default function ClassAccessPage({ params }: PageProps<"/teacher/classes/[id]/access">) {
  return (
    <Suspense fallback={<BodySkeleton height={560} />}>
      <Access params={params} />
    </Suspense>
  );
}

async function Access({ params }: { params: PageProps<"/teacher/classes/[id]/access">["params"] }) {
  const { id } = await params;
  const [, [group, own]] = await withRole(["teacher"], Promise.all([getClass(id), isOwnClass(id)]));
  if (!group || !own) redirect(`/teacher/classes/${id}`); // only covering this class
  const students = await getClassAccess(id);
  const open = students.filter((s) => s.login_active).length;
  const seats = Math.max((group.capacity ?? 0) - students.length, 0);

  return (
    <div className="flex flex-col gap-6">
      <Panel title="Сурагч нэмэх" description={seats ? `Ангид ${seats} суудал үлдсэн` : "Анги дүүрсэн. Суудлыг сургалтын алба нэмнэ."}>
        <AddClassStudents action={addClassStudents.bind(null, id)} full={!seats} />
      </Panel>
      <Panel title="Ангийн сурагчид" description={`${students.length} сурагчаас ${open} нь нэвтрэх эрхтэй`} bodyClassName="p-0">
        {students.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {students.map((s) => {
              const action = setClassStudentEmail.bind(null, id, s.student_id);
              return (
                <li key={s.student_id} className="grid items-center gap-x-5 gap-y-2 px-6 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
                  <span className="min-w-0 leading-tight">
                    <span className="block truncate text-[15px] font-semibold text-ink">{fullName(s)}</span>
                    <span className="tabular mt-0.5 block text-[12px] text-ink-muted">
                      {s.code}
                      {s.last_name ? "" : ", нэрээ хараахан оруулаагүй"}
                    </span>
                  </span>
                  {s.profile_id ? (
                    <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      <span className="min-w-0 flex-1 basis-48 leading-tight">
                        <span className="block truncate text-[14px] text-ink">{s.login_email}</span>
                        <span className="tabular mt-0.5 block text-[12px] text-ink-muted">
                          {s.last_sign_in_at ? `Сүүлд нэвтэрсэн ${formatDateTime(s.last_sign_in_at)}` : "Нэвтэрч үзээгүй"}
                        </span>
                      </span>
                      {s.login_active ? <Badge tone="green">Эрхтэй</Badge> : <Badge tone="red">Хаалттай</Badge>}
                      {s.login_active ? (
                        <DialogButton
                          label="Солих"
                          title={fullName(s)}
                          description={`Gmail-ийг солибол ${s.login_email} хаягаар дахин нэвтэрч чадахгүй.`}
                          variant="link"
                          size="sm"
                        >
                          <StudentEmail action={action} label="Шинэ Gmail" submitLabel="Солих" />
                        </DialogButton>
                      ) : null}
                    </span>
                  ) : (
                    <StudentEmail action={action} label={`${s.first_name}: Gmail`} submitLabel="Эрх олгох" defaultEmail={s.contact_email} inline />
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState title="Ангид сурагч алга" className="py-10">
            Дээрх хэсэгт сурагчдынхаа Gmail-ийг бичнэ үү.
          </EmptyState>
        )}
      </Panel>
    </div>
  );
}
