"use client";

import { Button, cn, type ButtonVariant } from "@eam/ui";
import { startTransition, useActionState, useEffect, useRef, type ReactNode, type SubmitEvent } from "react";
import { useDialog } from "@/components/dialog";
import { useToast } from "@/components/toaster";
import type { ActionState } from "@/lib/forms";

/**
 * A form bound to a Server Action. Shows the action's error under the fields and disables the submit button while it runs.
 * On success inside a dialog it closes the dialog and confirms with a toast; on a page it shows the message inline and
 * resets the inputs. Set `stayOpen` to keep a dialog open after saving.
 */
export function ActionForm({
  action,
  children,
  submitLabel,
  pendingLabel = "Хадгалж байна…",
  submitVariant = "primary",
  className,
  footerClassName,
  stayOpen = false,
  secondary,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  submitVariant?: ButtonVariant;
  className?: string;
  footerClassName?: string;
  stayOpen?: boolean;
  secondary?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const formRef = useRef<HTMLFormElement>(null);
  const dialog = useDialog();
  const toast = useToast();
  const closesDialog = Boolean(dialog) && !stayOpen;

  useEffect(() => {
    if (!state.ok) return;
    if (closesDialog) {
      toast(state.message ?? "Хадгаллаа.");
      dialog?.close();
    } else {
      formRef.current?.reset();
    }
    // Only react to a new result from the action.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // React resets a form after its action, even a failed one: typed text would be lost and a select would fall back to its
  // first option. Submitting it here keeps everything as it was until the action succeeds.
  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget, event.nativeEvent.submitter);
    startTransition(() => formAction(data));
  }

  return (
    <form ref={formRef} action={formAction} onSubmit={submit} className={cn("flex flex-col gap-4", className)}>
      {children}
      <div className={cn("flex flex-wrap items-center gap-3", footerClassName)}>
        <Button type="submit" variant={submitVariant} disabled={pending}>
          {pending ? pendingLabel : submitLabel}
        </Button>
        {secondary}
        <p aria-live="polite" className={cn("text-[13px]", state.error ? "text-negative" : "text-positive")}>
          {pending ? null : (state.error ?? (state.ok && !closesDialog ? (state.message ?? "Хадгаллаа.") : null))}
        </p>
      </div>
    </form>
  );
}
