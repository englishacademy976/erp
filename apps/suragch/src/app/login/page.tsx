import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Нэвтрэх" };

/** Where every signed-out visitor lands. There is no sign-up: the training office gives each classroom student their access. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthShell title="Танхимын ангийн сурагчдын платформ">
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  return <LoginForm next={next} reason={typeof params.error === "string" ? params.error : undefined} />;
}
