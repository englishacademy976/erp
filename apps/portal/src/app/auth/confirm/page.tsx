import { Button } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { confirmLink } from "./actions";
import { LINK_TYPES } from "./link-types";

export const metadata: Metadata = { title: "Нэвтрэх холбоос", referrer: "no-referrer" };

/** Where the office's one-time link or QR code lands. The token is spent only when the button is pressed. */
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
        <p className="mt-2 text-sm text-ink-muted">QR кодыг дахин уншуулах эсвэл захиргаанаас шинэ холбоос авна уу.</p>
      </>
    );
  }
  return (
    <form action={confirmLink} className="mt-10">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <h1 className="text-2xl font-bold">Тавтай морил!</h1>
      <p className="mt-2 text-[15px] text-ink-muted">Порталд орохын тулд доорх товчийг дарна уу. Холбоос нэг удаа ажиллана.</p>
      <Button type="submit" className="mt-6 w-full">
        Порталд орох
      </Button>
    </form>
  );
}
