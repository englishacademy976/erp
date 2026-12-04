"use client";

import { buttonClasses, cn, type ButtonSize, type ButtonVariant } from "@eam/ui";
import { X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Suspense, use, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

type DialogApi = { close: () => void };
const DialogContext = createContext<DialogApi | null>(null);

/** The surrounding dialog, if any. ActionForm uses it to close the dialog after a successful save. */
export function useDialog() {
  return use(DialogContext);
}

export type DialogSize = "sm" | "md" | "lg" | "xl";
const WIDTHS: Record<DialogSize, string> = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" };

/**
 * A native <dialog> shown with showModal(): focus is trapped, Esc closes it, the page behind is inert.
 * A click on the dimmed backdrop also closes it.
 */
function DialogShell({
  open,
  onClose,
  title,
  description,
  size = "md",
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  size?: DialogSize;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "m-auto max-h-none w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-line bg-surface p-0 text-left text-ink",
        "shadow-[0_24px_64px_-16px_rgb(17_17_20/0.35)]",
        "open:animate-dialog-in",
        WIDTHS[size],
      )}
    >
      {open ? (
        <div className="flex max-h-[calc(100dvh-3rem)] flex-col">
          <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-4">
            <div className="min-w-0">
              <h2 id="dialog-title" className="text-lg font-semibold tracking-[-0.01em]">
                {title}
              </h2>
              {description ? <div className="mt-0.5 text-[13px] text-ink-muted">{description}</div> : null}
            </div>
            <button
              type="button"
              onClick={onClose}
              className={cn(
                "-mr-2 grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-sunken hover:text-ink",
                "focus-visible:outline-2 focus-visible:outline-accent",
              )}
            >
              <X className="size-5" aria-hidden />
              <span className="sr-only">Хаах</span>
            </button>
          </header>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
        </div>
      ) : null}
    </dialog>
  );
}

/** A button that opens its children in a dialog. Forms inside close the dialog when they save. */
export function DialogButton({
  label,
  title,
  description,
  size,
  variant = "primary",
  buttonSize = "md",
  triggerClassName,
  icon,
  children,
}: {
  label: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  size?: DialogSize;
  variant?: ButtonVariant | "link";
  buttonSize?: ButtonSize;
  /** Replaces the default button styling entirely. */
  triggerClassName?: string;
  icon?: ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const className =
    triggerClassName ??
    (variant === "link"
      ? "cursor-pointer text-[15px] font-medium text-accent hover:text-accent-strong focus-visible:underline focus-visible:outline-none"
      : buttonClasses({ variant, size: buttonSize }));
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)} aria-haspopup="dialog">
        {icon}
        {label}
      </button>
      <DialogContext value={{ close }}>
        <DialogShell open={open} onClose={close} title={title} description={description} size={size}>
          {children}
        </DialogShell>
      </DialogContext>
    </>
  );
}

/**
 * The dialog for an intercepted route (app/(app)/@modal/(.)…). Closing goes back in history, which removes the modal
 * and keeps the page underneath exactly as it was. Opening the same URL directly renders the full page instead.
 */
export function RouteModal(props: RouteModalProps) {
  // usePathname() is URL data; on dynamic routes it may only be read inside a Suspense boundary.
  return (
    <Suspense fallback={null}>
      <RouteModalInner {...props} />
    </Suspense>
  );
}

type RouteModalProps = { title: ReactNode; description?: ReactNode; size?: DialogSize; children: ReactNode };

function RouteModalInner({ title, description, size = "lg", children }: RouteModalProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [openedAt] = useState(pathname);
  const [open, setOpen] = useState(true);
  // Next.js hides a closed dialog's route instead of unmounting it (hiding runs this cleanup), so the next visit would find it
  // still closed.
  useEffect(() => () => setOpen(true), []);
  // The @modal slot keeps its last content when the app navigates to a page that is not intercepted
  // (e.g. a link inside the dialog to a full page). The dialog belongs to the URL it opened on, so it steps aside.
  if (pathname !== openedAt) return null;
  const close = () => {
    if (!open) return;
    setOpen(false);
    router.back();
  };
  return (
    <DialogContext value={{ close }}>
      <DialogShell open={open} onClose={close} title={title} description={description} size={size}>
        {children}
      </DialogShell>
    </DialogContext>
  );
}

/** A link that also closes the dialog it sits in, for menus that hand off to another dialog or page. */
export function DialogLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  const dialog = useDialog();
  return (
    <Link
      {...props}
      onClick={(event) => {
        onClick?.(event);
        dialog?.close();
      }}
    />
  );
}
