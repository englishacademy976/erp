"use client";

import { Button, cn, Field, Input } from "@eam/ui";
import { startTransition, useActionState, type SubmitEvent } from "react";
import type { FormState } from "@/lib/form";
import { showPhone } from "@/lib/show-phone";
import { FormStatus } from "./forms";

/** A Mongolian number: +976 stands in front, the student types the eight digits. */
export function PhoneInput({ defaultValue, className }: { defaultValue?: string | null; className?: string }) {
  return (
    <span className="relative block">
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[16px] text-ink-muted">
        +976
      </span>
      <Input
        id="phone"
        name="phone"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        required
        maxLength={16}
        placeholder="9911 2233"
        defaultValue={defaultValue ? showPhone(defaultValue) : ""}
        className={cn("h-12 pl-15 text-[16px] tracking-wide", className)}
      />
    </span>
  );
}

/** The student's own number alone: asked once if it is missing, and changed in the settings. */
export function PhoneForm({
  action,
  phone,
  submitLabel,
  hint,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  phone?: string | null;
  submitLabel: string;
  hint?: string;
}) {
  const [state, save, pending] = useActionState(action, {});
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault(); // React would empty the form after a refused save
    const data = new FormData(event.currentTarget);
    startTransition(() => save(data));
  }
  return (
    <form action={save} onSubmit={submit} className="flex flex-col gap-5">
      <Field label="Утасны дугаар" htmlFor="phone" hint={hint}>
        <PhoneInput defaultValue={phone} />
      </Field>
      <FormStatus state={state} />
      <Button type="submit" disabled={pending} className="h-12 w-full bg-action text-[16px] font-semibold hover:bg-action-strong sm:w-auto sm:px-8">
        {pending ? "Түр хүлээнэ үү…" : submitLabel}
      </Button>
    </form>
  );
}
