import { GoogleButton } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Нэвтрэх" };

/** Why someone was sent back to this page (`?error=`). */
const REASONS = new Map([
  ["link", "Холбоосны хугацаа дууссан эсвэл ашиглагдсан байна. Сургалтын албанаас шинэ холбоос авна уу."],
  ["unregistered", "Энэ Gmail бүртгэлгүй байна. Бүртгэлтэй Gmail-ээ сонгоно уу."],
  ["google", "Google-ээр нэвтэрч чадсангүй. Дахин оролдоно уу."],
]);

/** Where every signed-out visitor lands. Students sign in with the Gmail the training office registered: no password and no sign-up. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell
      title="Танхимын ангийн сурагчдын платформ"
      description="Зөвхөн танхимын ангийн сурагчдад зориулсан тул бүртгэлтэй Gmail хаягтай сурагчид л нэвтэрнэ."
    >
      <Suspense fallback={<GoogleButton />}>
        <SignIn searchParams={searchParams} />
      </Suspense>
      <p className="mt-5 text-[15px] leading-relaxed text-balance text-ink-muted">Асуудал гарвал анги хариуцсан багштайгаа холбогдоно уу.</p>
    </AuthShell>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next, error } = await searchParams;
  const reason = typeof error === "string" ? REASONS.get(error) : undefined;
  return (
    <>
      {reason ? (
        <p role="alert" className="mb-4 rounded-lg bg-negative-soft px-3 py-2 text-[14px] text-negative">
          {reason}
        </p>
      ) : null}
      <GoogleButton next={typeof next === "string" ? next : undefined} />
    </>
  );
}
