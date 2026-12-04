import { Panel, Skeleton } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { TeacherFields } from "@/components/teacher-fields";
import { MANAGERS, requireRole } from "@/lib/auth";
import { createTeacher } from "../actions";

export const metadata: Metadata = { title: "Багш нэмэх" };

export default function NewTeacherPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Багш нэмэх" description="Нэмсний дараа долоо хоногийн ажлын цагийг тохируулна." />
      <Suspense fallback={<Skeleton className="h-[520px] rounded-[10px]" />}>
        <NewTeacher />
      </Suspense>
    </div>
  );
}

async function NewTeacher() {
  await requireRole(MANAGERS);
  return (
    <Panel>
      <ActionForm action={createTeacher} submitLabel="Нэмэх" footerClassName="border-t border-line pt-4">
        <TeacherFields />
      </ActionForm>
    </Panel>
  );
}
