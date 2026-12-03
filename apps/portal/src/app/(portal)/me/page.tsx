import type { Metadata } from "next";
import { Suspense } from "react";
import { PasswordForm, ProfileForm } from "@/components/forms";
import { Card, Loading, PageTitle } from "@/components/page-title";
import { SignOutButton } from "@/components/sign-out-button";
import { getMe } from "@/lib/data";
import { saveProfile, setPassword } from "./actions";

export const metadata: Metadata = { title: "Би" };

export default function MePage() {
  return (
    <>
      <PageTitle title="Би" />
      <Suspense fallback={<Loading />}>
        <Me />
      </Suspense>
    </>
  );
}

async function Me() {
  const { user, students } = await getMe();
  const me = user.role === "student" ? students[0] : null;
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <p className="text-[15px] font-semibold">{user.fullName}</p>
        <p className="text-[14px] text-ink-muted">{user.email}</p>
        {user.role === "parent" ? <p className="mt-1 text-[13px] text-ink-muted">Эцэг эх: {students.map((s) => s.first_name).join(", ")}</p> : null}
      </Card>
      {me ? (
        <Card title="Миний профайл">
          <ProfileForm action={saveProfile} defaults={me} />
        </Card>
      ) : null}
      <Card title="Нууц үг солих">
        <PasswordForm action={setPassword} />
      </Card>
      <div>
        <SignOutButton />
      </div>
    </div>
  );
}
