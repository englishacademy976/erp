import { Button } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { confirmLink } from "./actions";
import { LINK_TYPES } from "./link-types";

export const metadata: Metadata = { title: "Нэвтрэх холбоос", referrer: "no-referrer" };

/**
 * Landing page for invitation, password-reset and sign-in links. Opening the link only shows a button; the token is spent
 * when the person presses it (see actions.ts).
 */
export default function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Brand />
      <Suspense fallback={null}>
        <ConfirmForm searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ConfirmForm({ searchParams }: { searchParams: PageProps<"/auth/confirm">["searchParams"] }) {
  const params = await searchParams;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : "";
  const type = typeof params.type === "string" ? params.type : "";
  if (!tokenHash || !(LINK_TYPES as readonly string[]).includes(type)) {
    return (
      <>
        <h1 className="mt-10 text-xl font-semibold">Холбоос буруу байна</h1>
        <p className="mt-2 text-sm text-ink-muted">Холбоосыг бүтнээр нь хуулсан эсэхээ шалгаарай, эсвэл админаас шинэ холбоос авна уу.</p>
      </>
    );
  }
  return (
    <form action={confirmLink} className="mt-10">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <h1 className="text-xl font-semibold">{type === "magiclink" ? "Системд нэвтрэх" : "Нууц үгээ тохируулах"}</h1>
      <p className="mt-2 text-sm text-ink-muted">Үргэлжлүүлэх товчийг дарна уу. Холбоос нэг удаа ажиллана.</p>
      <Button type="submit" className="mt-6">
        Үргэлжлүүлэх
      </Button>
    </form>
  );
}
