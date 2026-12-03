import { roleLabels } from "@eam/db";
import { Field, Input, Panel, Skeleton } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/page-header";
import { requireAccount } from "@/lib/auth";
import { changePassword } from "./actions";

export const metadata: Metadata = { title: "Миний бүртгэл" };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <div className="max-w-xl">
      <PageHeader title="Миний бүртгэл" />
      <Suspense fallback={<Skeleton className="h-96 rounded-[10px]" />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const [user, params] = await Promise.all([requireAccount({ allowPasswordChange: true }), searchParams]);
  const firstTime = params["set-password"] === "1" || user.mustChangePassword;
  return (
    <div className="flex flex-col gap-6">
      <Panel>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          <dt className="text-ink-muted">Нэр</dt>
          <dd>{user.fullName}</dd>
          <dt className="text-ink-muted">Имэйл</dt>
          <dd>{user.email}</dd>
          <dt className="text-ink-muted">Эрх</dt>
          <dd>{roleLabels[user.role]}</dd>
        </dl>
      </Panel>
      <Panel
        title={firstTime ? "Нууц үгээ тохируулна уу" : "Нууц үг солих"}
        description={
          user.mustChangePassword
            ? "Таны бүртгэл түр нууц үгтэй байна. Үргэлжлүүлэхийн өмнө өөрийн нууц үгийг сонгоно уу: дор хаяж 10 тэмдэгт, үсэг ба тоо."
            : "Дор хаяж 10 тэмдэгт, үсэг ба тоо. Бусадтай хуваалцахгүй байна уу."
        }
      >
        <ActionForm action={changePassword} submitLabel="Нууц үг солих" resetOnSuccess>
          <Field label="Шинэ нууц үг" htmlFor="password">
            <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
          </Field>
          <Field label="Дахин оруулах" htmlFor="confirm">
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
          </Field>
        </ActionForm>
      </Panel>
    </div>
  );
}
