import { buttonClasses } from "@eam/ui";
import { createClient } from "@eam/server/supabase";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { setPassword, saveProfile } from "@/app/(portal)/me/actions";
import { Brand } from "@/components/brand";
import { PasswordForm, ProfileForm } from "@/components/forms";
import { Card } from "@/components/page-title";
import { getMe } from "@/lib/data";

export const metadata: Metadata = { title: "Тавтай морил" };

/** First visit after the office's one-time link: choose a password (to sign in next time), then, for students, a profile. */
export default function WelcomePage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-8">
      <Brand />
      <Suspense fallback={null}>
        <Welcome />
      </Suspense>
    </main>
  );
}

async function Welcome() {
  const [{ user, students }, supabase] = await Promise.all([getMe(), createClient()]);
  const { data } = await supabase.auth.getClaims();
  const passwordSet = (data?.claims?.app_metadata as { password_set?: boolean } | undefined)?.password_set === true;
  const me = user.role === "student" ? students[0] : null;

  return (
    <div className="mt-8 flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Тавтай морил, {me?.first_name ?? user.fullName}!</h1>
      {!passwordSet ? (
        <Card title="1. Нууц үгээ сонгоорой">
          <p className="mb-3 text-[14px] text-ink-muted">Дараа нь {user.email} хаяг, энэ нууц үгээр нэвтэрнэ.</p>
          <PasswordForm action={setPassword} />
        </Card>
      ) : null}
      {me && !me.profile_completed ? (
        <Card title={`${passwordSet ? "1" : "2"}. Профайлаа бөглөөд +30 XP ав`}>
          <ProfileForm action={saveProfile} defaults={me} submitLabel="Хадгалах" />
        </Card>
      ) : null}
      <Link href="/" className={buttonClasses({ className: "w-full" })}>
        Порталд орох
      </Link>
    </div>
  );
}
