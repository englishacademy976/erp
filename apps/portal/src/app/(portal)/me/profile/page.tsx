import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileForm } from "@/components/forms";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { getMe } from "@/lib/data";
import { saveProfile } from "../actions";

export const metadata: Metadata = { title: "Профайл засах" };

export default function ProfileEditPage() {
  return (
    <>
      <PageHeader title="Профайл засах" description="Анх бүрэн бөглөхөд +30 XP" back={{ href: "/me", label: "Профайл" }} />
      <Suspense fallback={<Loading className="h-[480px]" />}>
        <ProfileEdit />
      </Suspense>
    </>
  );
}

async function ProfileEdit() {
  const { me } = await getMe();
  if (!me) return <NotLinked />;
  return (
    <div className="max-w-3xl">
      <Card>
        <ProfileForm action={saveProfile} defaults={me} />
      </Card>
    </div>
  );
}
