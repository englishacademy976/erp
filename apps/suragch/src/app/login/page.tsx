import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Нэвтрэх" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">Сайн уу!</h1>
      <p className="mt-1 mb-5 text-[14px] text-ink-muted">Өөрийн имэйл, нууц үгээр нэвтэрнэ үү.</p>
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
      <p className="mt-6 border-t border-line pt-4 text-[13px] text-ink-muted">Анх удаа бол сургалтын албанаас нэвтрэх холбоос эсвэл QR код авна уу.</p>
    </AuthShell>
  );
}

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  return <LoginForm next={next} linkError={params.error === "link"} />;
}
