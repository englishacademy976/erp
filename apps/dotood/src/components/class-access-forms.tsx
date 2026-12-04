"use client";

import { Button, cn, Field, Input } from "@eam/ui";
import { startTransition, useActionState, useEffect, useRef, type SubmitEvent } from "react";
import { useDialog } from "@/components/dialog";
import { useToast } from "@/components/toaster";
import type { ActionState } from "@/lib/forms";

type Action = (state: ActionState, fd: FormData) => Promise<ActionState>;

/** Submits without React's automatic reset, so a refused form keeps what was typed. */
function useForm(action: Action, onSaved: (form: HTMLFormElement | null, message?: string) => void) {
  const [state, save, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) onSaved(ref.current, state.message);
    // Only react to a new result from the action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => save(data));
  };
  return { state, pending, form: { ref, onSubmit } };
}

/** One student after another: once saved, the fields empty and the cursor is back at the start for the next child. */
export function AddClassStudent({ action, full }: { action: Action; full: boolean }) {
  const { state, pending, form } = useForm(action, (el) => {
    el?.reset();
    el?.querySelector("input")?.focus();
  });
  return (
    <form {...form}>
      <fieldset
        disabled={full || pending}
        className="grid items-end gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.6fr)_auto]"
      >
        <Field label="Овог" htmlFor="last_name">
          <Input id="last_name" name="last_name" required maxLength={80} autoComplete="off" />
        </Field>
        <Field label="Нэр" htmlFor="first_name">
          <Input id="first_name" name="first_name" required maxLength={80} autoComplete="off" />
        </Field>
        <Field label="Gmail" htmlFor="student-email">
          <Input id="student-email" name="email" type="email" required maxLength={200} autoComplete="off" placeholder="ner@gmail.com" />
        </Field>
        <Button type="submit" disabled={full || pending}>
          {pending ? "Бүртгэж байна…" : "Нэмэх"}
        </Button>
      </fieldset>
      <p aria-live="polite" className={cn("mt-3 text-[13px]", state.error ? "text-negative" : "text-ink-muted")}>
        {pending ? null : (state.error ?? state.message ?? "Сурагч энэ Gmail-ээрээ «Google-ээр нэвтрэх» дарахад шууд энэ ангидаа орно.")}
      </p>
    </form>
  );
}

/** The Gmail of a student already in the class: on their row, or in a dialog to change it. */
export function StudentEmail({
  action,
  label,
  submitLabel,
  defaultEmail,
  inline = false,
}: {
  action: Action;
  label: string;
  submitLabel: string;
  defaultEmail?: string | null;
  inline?: boolean;
}) {
  const dialog = useDialog();
  const toast = useToast();
  const { state, pending, form } = useForm(action, (_, message) => {
    toast(message ?? "Хадгаллаа.");
    dialog?.close();
  });
  return (
    <form {...form} className="flex flex-wrap items-center gap-2">
      <Input
        name="email"
        type="email"
        required
        maxLength={200}
        autoComplete="off"
        aria-label={label}
        placeholder="ner@gmail.com"
        defaultValue={defaultEmail ?? ""}
        className={cn("min-w-0 flex-1 basis-48", inline && "h-9 text-[13px]")}
      />
      <Button type="submit" variant={inline ? "secondary" : "primary"} size={inline ? "sm" : "md"} disabled={pending}>
        {pending ? "Түр хүлээнэ үү…" : submitLabel}
      </Button>
      <p aria-live="polite" className={cn("basis-full text-[12px] text-negative", !state.error && "hidden")}>
        {state.error}
      </p>
    </form>
  );
}
