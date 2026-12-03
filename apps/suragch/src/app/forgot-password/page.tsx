import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Нууц үг сэргээх" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Нууц үгээ мартсан уу?" description="Бүртгэлтэй имэйлээ оруулна уу. Сургалтын алба шалгаад танд шинэ нэвтрэх холбоос эсвэл QR код өгнө.">
      <ForgotForm />
      <p className="mt-5 text-[14px] text-ink-muted">
        Нууц үгээ санасан уу?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Нэвтрэх
        </Link>
      </p>
    </AuthShell>
  );
}
