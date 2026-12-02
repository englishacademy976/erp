import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Эрх хүлээгдэж байна" };

export default function PendingPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Brand />
      <h1 className="mt-10 text-xl font-semibold">Таны эрх идэвхжээгүй байна</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Та нэвтэрсэн ч админ таны эрхийг (менежер, нягтлан, багш) хараахан тохируулаагүй байна. Захиргаанд хандаад дахин нэвтэрнэ үү.
      </p>
      <div className="mt-6">
        <SignOutButton />
      </div>
    </main>
  );
}
