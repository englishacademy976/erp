import { buttonClasses } from "@eam/ui";
import { createClient } from "@eam/server/supabase";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { saveProfile, setPassword } from "@/app/(portal)/me/actions";
import { Brand } from "@/components/brand";
import { PasswordForm, ProfileForm } from "@/components/forms";
import { Card } from "@/components/page";
import { requestNow } from "@/lib/clock";
import { getMe } from "@/lib/data";

export const metadata: Metadata = { title: "Тавтай морил" };

/**
 * Where the office's one-time link lands: choose a password (to sign in with email next time), then fill in the profile.
 * A student who forgot their password gets a new link from the office and sets a new one here.
 */
export default function WelcomePage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <Brand />
      <Suspense fallback={null}>
        <Welcome />
      </Suspense>
    </main>
  );
}

const LINK_METHODS = new Set(["otp", "magiclink", "recovery", "invite"]);

async function Welcome() {
  const [{ user, me }, supabase] = await Promise.all([getMe(), createClient()]);
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { app_metadata?: { password_set?: boolean }; amr?: { method?: string; timestamp?: number }[] } | undefined;
  const passwordSet = claims?.app_metadata?.password_set === true;
  const now = Math.floor((await requestNow()) / 1000);
  const viaFreshLink = (claims?.amr ?? []).some((a) => LINK_METHODS.has(String(a.method)) && now - Number(a.timestamp ?? 0) < 30 * 60);
  const askPassword = !passwordSet || viaFreshLink;
  const askProfile = me != null && !me.profile_completed;

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.02em] text-ink">Тавтай морил, {me?.first_name ?? user.fullName}!</h1>
        <p className="mt-1 text-[15px] text-ink-muted">Өдрийн 50 үг, багшийн даалгавар, хуваарь, ахиц бүгд энд байна.</p>
      </div>
      {askPassword ? (
        <Card
          title={passwordSet ? "Шинэ нууц үг тохируулах" : "1. Нууц үгээ сонгоорой"}
          description={`Дараа нь ${user.email} хаяг, энэ нууц үгээр нэвтэрнэ.${passwordSet ? " Нууц үгээ мартаагүй бол алгасаж болно." : ""}`}
        >
          <PasswordForm action={setPassword} />
        </Card>
      ) : null}
      {askProfile ? (
        <Card title={`${askPassword && !passwordSet ? "2. " : ""}Профайлаа бөглөөд +30 XP аваарай`}>
          <ProfileForm action={saveProfile} defaults={me} submitLabel="Хадгалах" />
        </Card>
      ) : null}
      <Link href="/" className={buttonClasses({ className: "w-full sm:w-auto sm:self-start" })}>
        Платформд орох
      </Link>
    </div>
  );
}
