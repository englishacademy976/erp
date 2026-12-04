import { GoogleButton } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";

export const metadata: Metadata = { title: "Нэвтрэх" };

/** Why someone was sent back to this page (`?error=`). */
const REASONS = new Map([
  ["unregistered", "Энэ Gmail-д нэвтрэх эрх олгоогүй байна. Эрх олгосон Gmail-ээ сонгоно уу."],
  ["google", "Google-ээр нэвтэрч чадсангүй. Дахин оролдоно уу."],
]);

/** Staff sign in with the Gmail the engineer gave access to (/system/users): no password and no sign-up. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-[380px]">
        <Brand />
        <div className="mt-8 rounded-2xl border border-line bg-surface p-7">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Системд нэвтрэх</h1>
          <p className="mt-1 mb-5 text-[15px] leading-relaxed text-ink-muted">Эрх олгосон Gmail хаягаараа нэвтэрнэ.</p>
          <Suspense fallback={<GoogleButton />}>
            <SignIn searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-6 text-[15px] leading-relaxed text-ink-muted">Нэвтрэх эрхийг системийн инженер олгоно.</p>
      </div>
    </main>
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
