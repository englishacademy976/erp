import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Эрх хүлээгдэж байна" };

export default function PendingPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Brand />
      <h1 className="mt-10 text-xl font-semibold">Таны бүртгэл идэвхгүй байна</h1>
      <p className="mt-2 text-sm text-ink-muted">Академийн захиргаанд хандаж шинэ нэвтрэх холбоос авна уу.</p>
      <div className="mt-6">
        <SignOutButton />
      </div>
    </main>
  );
}
