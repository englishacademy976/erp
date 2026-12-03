import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Нэвтрэх" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-[380px]">
        <Brand />
        <div className="mt-8 rounded-2xl border border-line bg-surface p-6">
          <h1 className="text-2xl font-bold tracking-[-0.02em]">Сайн уу!</h1>
          <p className="mt-1 mb-5 text-[13px] text-ink-muted">Сурагч, эцэг эх өөрийн имэйл, нууц үгээр нэвтэрнэ.</p>
          <Suspense fallback={<LoginForm />}>
            <LoginFormWithParams searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-6 text-[13px] text-ink-muted">Анх удаа бол академийн захиргаанаас нэвтрэх холбоос эсвэл QR код авна уу.</p>
      </div>
    </main>
  );
}

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  return <LoginForm next={next} linkError={params.error === "link"} />;
}
