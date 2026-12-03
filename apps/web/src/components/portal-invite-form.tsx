"use client";

import { Button, Field, Input } from "@eam/ui";
import { Copy } from "lucide-react";
import { useActionState, useState } from "react";
import type { InviteState } from "@/app/(app)/students/portal-actions";

/**
 * Creates a portal account and shows the one-time sign-in link once, as a QR code and a link to copy. The dialog stays
 * open so the staff member can hand it over; closing it forgets the link.
 */
export function PortalInviteForm({
  action,
  kind,
  defaultEmail,
}: {
  action: (state: InviteState, fd: FormData) => Promise<InviteState>;
  kind: "student" | "parent";
  defaultEmail?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [copied, setCopied] = useState(false);

  if (state.link) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        {/* The SVG is generated on our server from the link (no third-party QR service sees it). */}
        <div className="size-56 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: state.qr ?? "" }} />
        <p className="text-[14px] text-ink">
          <span className="font-medium">{state.email}</span> хаягийн нэг удаагийн нэвтрэх холбоос. 1 цагийн дотор, нэг удаа ажиллана.
        </p>
        <p className="text-[13px] text-ink-muted">
          Утсаараа QR уншуулах эсвэл холбоосыг хуулж мессежээр явуулна уу. Энэ цонхыг хаавал холбоос дахин харагдахгүй.
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(state.link ?? "");
            setCopied(true);
          }}
        >
          <Copy aria-hidden />
          {copied ? "Хуулсан" : "Холбоос хуулах"}
        </Button>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {kind === "parent" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Овог нэр" htmlFor="parent-name">
            <Input id="parent-name" name="full_name" required maxLength={120} />
          </Field>
          <Field label="Хэн болох" htmlFor="parent-relation" hint="ж: ээж, аав">
            <Input id="parent-relation" name="relation" maxLength={40} />
          </Field>
        </div>
      ) : null}
      <Field label="Имэйл" htmlFor={`${kind}-email`} hint="Нэвтрэх нэр болно. Холбоосоор орсны дараа өөрийн нууц үгийг тохируулна.">
        <Input id={`${kind}-email`} name="email" type="email" required maxLength={200} defaultValue={defaultEmail ?? ""} autoComplete="off" />
      </Field>
      {state.error ? (
        <p role="alert" className="text-[14px] text-negative">
          {state.error}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Үүсгэж байна…" : "Нэвтрэх холбоос үүсгэх"}
        </Button>
      </div>
    </form>
  );
}
