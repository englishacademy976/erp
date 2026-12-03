import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Нууц үг сэргээх" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell>
      <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">Нууц үгээ мартсан уу?</h1>
      <p className="mt-1 mb-5 text-[14px] text-ink-muted">
        Бүртгэлтэй имэйлээ оруулна уу. Сургалтын алба шалгаад танд шинэ нэвтрэх холбоос эсвэл QR код өгнө. Түүгээр орж шинэ нууц үгээ сонгоно.
      </p>
      <ForgotForm />
      <p className="mt-6 border-t border-line pt-4 text-[13px] text-ink-muted">
        Нууц үгээ санасан уу?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Нэвтрэх
        </Link>
      </p>
    </AuthShell>
  );
}
