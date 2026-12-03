import { Button } from "@eam/ui";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { confirmLink } from "./actions";
import { LINK_TYPES } from "./link-types";

export const metadata: Metadata = { title: "Нэвтрэх холбоос", referrer: "no-referrer" };

/** Where the office's one-time link or QR code lands. The token is spent only when the button is pressed. */
export default function ConfirmPage({ searchParams }: PageProps<"/auth/confirm">) {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <ConfirmForm searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function ConfirmForm({ searchParams }: { searchParams: PageProps<"/auth/confirm">["searchParams"] }) {
  const params = await searchParams;
  const tokenHash = typeof params.token_hash === "string" ? params.token_hash : "";
  const type = typeof params.type === "string" ? params.type : "";
  if (!tokenHash || !(LINK_TYPES as readonly string[]).includes(type)) {
    return (
      <>
        <h1 className="text-xl font-semibold text-ink">Холбоос буруу байна</h1>
        <p className="mt-2 text-[14px] text-ink-muted">QR кодыг дахин уншуулах эсвэл сургалтын албанаас шинэ холбоос авна уу.</p>
      </>
    );
  }
  return (
    <form action={confirmLink}>
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value={type} />
      <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">Тавтай морил!</h1>
      <p className="mt-2 text-[15px] text-ink-muted">Платформд орохын тулд доорх товчийг дарна уу. Холбоос нэг удаа ажиллана.</p>
      <Button type="submit" className="mt-6 h-11 w-full bg-action hover:bg-action-strong">
        Платформд орох
      </Button>
    </form>
  );
}
