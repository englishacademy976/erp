import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ChangePasswordForm } from "@/components/forms";
import { Card, PageHeader } from "@/components/page";
import { changePassword } from "../actions";

export const metadata: Metadata = { title: "Нууц үг солих" };

export default function PasswordPage() {
  return (
    <>
      <PageHeader title="Нууц үг солих" back={{ href: "/me", label: "Профайл" }} />
      <div className="grid max-w-4xl grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-6">
        <Card>
          <ChangePasswordForm action={changePassword} />
        </Card>
        <Card>
          <ShieldCheck className="size-6 text-accent" aria-hidden />
          <p className="mt-3 text-[14px] font-semibold text-ink">Найдвартай нууц үг</p>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-4 text-[13px] text-ink-muted">
            <li>8-аас дээш тэмдэгт, үсэг ба тоо</li>
            <li>Өөр сайтад ашигладаг нууц үгээ бүү давтаарай</li>
            <li>Хэнд ч, ангийнхандаа ч бүү хэлээрэй</li>
          </ul>
          <p className="mt-4 border-t border-line pt-3 text-[13px] text-ink-muted">
            Одоогийн нууц үгээ мартсан бол гараад нэвтрэх хуудасны «Нууц үгээ мартсан уу?» холбоосыг ашиглана уу.
          </p>
        </Card>
      </div>
    </>
  );
}
