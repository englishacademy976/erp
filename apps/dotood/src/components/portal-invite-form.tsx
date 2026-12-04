"use client";

import { Button, Field, Input } from "@eam/ui";
import { Copy } from "lucide-react";
import { useActionState, useState } from "react";
import type { InviteState } from "@/app/(staff)/students/portal-actions";

/**
 * Creates a portal account and shows the one-time sign-in link once, as a QR code and a link to copy. The dialog stays
 * open so the staff member can hand it over; closing it forgets the link.
 */
export function PortalInviteForm({
  action,
  defaultEmail,
  currentEmail,
}: {
  action: (state: InviteState, fd: FormData) => Promise<InviteState>;
  defaultEmail?: string | null;
  /** The email the student signs in with now; saving a different one closes it. */
  currentEmail?: string | null;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [copied, setCopied] = useState(false);

  if (state.link) {
    return (
      <div className="flex flex-col items-center gap-4 text-center">
        {state.email?.endsWith("@gmail.com") ? (
          <p className="rounded-lg bg-accent-soft px-3 py-2 text-[14px] text-ink">
            Бүртгэгдлээ. Сурагч одоо нэвтрэх хуудсан дээр «Google-ээр нэвтрэх» дарж орно. Доорх QR заавал биш.
          </p>
        ) : null}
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
      <Field
        label="Gmail хаяг"
        htmlFor="student-email"
        hint={
          currentEmail
            ? `Имэйлийг солибол ${currentEmail} хаягаар дахин нэвтэрч чадахгүй болно.`
            : "Сурагчийн өөрийн Gmail-ийг үсэг алдалгүй бичнэ үү: энэ хаягийн эзэн сурагчийн мэдээллийг харна."
        }
      >
        <Input id="student-email" name="email" type="email" required maxLength={200} defaultValue={defaultEmail ?? ""} autoComplete="off" />
      </Field>
      {state.error ? (
        <p role="alert" className="text-[14px] text-negative">
          {state.error}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Хадгалж байна…" : currentEmail ? "Хадгалаад холбоос авах" : "Эрх нээх"}
        </Button>
      </div>
    </form>
  );
}
