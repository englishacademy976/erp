"use client";

import { Button, cn, Field, Input, Textarea } from "@eam/ui";
import { startTransition, useActionState, useEffect, useRef, useState, type SubmitEvent } from "react";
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

type AddState = ActionState & { left?: string };

/** The Gmails of new students, one a line. Those that could not be added stay in the box with the reason under it. */
export function AddClassStudents({ action, full }: { action: (state: AddState, fd: FormData) => Promise<AddState>; full: boolean }) {
  const [state, save, pending] = useActionState(action, {});
  const [emails, setEmails] = useState("");
  const count = emails.split(/[\s,;]+/).filter(Boolean).length;

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => save(data));
  }
  // What the server sends back replaces what was typed, once per answer.
  const [seen, setSeen] = useState(state);
  if (state !== seen) {
    setSeen(state);
    setEmails(state.left ?? (state.ok ? "" : emails));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label="Сурагчийн Gmail" htmlFor="student-emails" hint="Хэд хэдэн сурагчийг мөр мөрөөр нь эсвэл зайгаар тусгаарлаж нэг дор оруулж болно.">
        <Textarea
          id="student-emails"
          name="emails"
          required
          rows={4}
          disabled={full}
          value={emails}
          onChange={(event) => setEmails(event.target.value)}
          placeholder={"suragch1@gmail.com\nsuragch2@gmail.com"}
          autoCapitalize="off"
          spellCheck={false}
        />
      </Field>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" disabled={full || pending}>
          {pending ? "Нэмж байна…" : count > 1 ? `${count} сурагч нэмэх` : "Сурагч нэмэх"}
        </Button>
        <p aria-live="polite" className="text-[13px] text-ink-muted">
          {pending ? null : (state.message ?? (state.error ? null : "Сурагч анх нэвтрэхдээ овог, нэр, нас, хүйсээ өөрөө оруулна."))}
        </p>
      </div>
      {state.error && !pending ? (
        <p role="alert" className="rounded-lg bg-negative-soft px-3 py-2 text-[13px] whitespace-pre-line text-negative">
          {state.error}
        </p>
      ) : null}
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
