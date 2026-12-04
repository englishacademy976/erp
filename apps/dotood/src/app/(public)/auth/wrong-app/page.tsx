import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Нэвтрэх эрхгүй" };

/** An account with no role here. It says nothing about the student site, and links nowhere. */
export default function WrongAppPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Brand />
      <h1 className="mt-10 text-xl font-semibold">Энэ бүртгэлээр нэвтрэх эрхгүй байна</h1>
      <div className="mt-6">
        <SignOutButton />
      </div>
    </main>
  );
}
