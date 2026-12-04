"use client";

import { buttonClasses, cn, type ButtonSize, type ButtonVariant } from "@eam/ui";
import { X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, Suspense, use, useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";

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

  // Next.js hides a page it leaves rather than unmounting it. Hiding runs the cleanup, so no dialog stays open on a hidden page.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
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

/** Closes a dialog once the app has moved to another address. Mounted only while it is open: the address is URL data. */
function CloseOnLeave({ close }: { close: () => void }) {
  const pathname = usePathname();
  const [openedAt] = useState(pathname);
  const left = pathname !== openedAt;
  useEffect(() => {
    if (left) close();
  }, [left, close]);
  return null;
}

/** A button that opens its children in a dialog. Forms inside close the dialog when they save; leaving the page closes it too. */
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
  useLayoutEffect(() => () => setOpen(false), []); // the page was hidden: it must not come back with its dialog open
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
      {open ? (
        <Suspense fallback={null}>
          <CloseOnLeave close={close} />
        </Suspense>
      ) : null}
    </>
  );
}

/**
 * The dialog for an intercepted route (app/(staff)/@modal/(.)…). Closing goes back in history, which removes the modal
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
  // The @modal slot keeps its last content when the app goes on to a page that is not a dialog (a catch-all that empties it would
  // also claim /login). The dialog belongs to the address it opened on, so it steps aside.
  const here = pathname === openedAt;
  const [{ visit, open }, set] = useState({ visit: 0, open: true });
  // Left or hidden, it is never unmounted: the next visit must find it open again, with an empty form.
  useLayoutEffect(() => () => set((last) => ({ visit: last.visit + 1, open: true })), [here]);
  if (!here) return null;
  const close = () => {
    if (!open) return;
    set({ visit, open: false });
    router.back();
  };
  return (
    <DialogContext value={{ close }}>
      <DialogShell key={visit} open={open} onClose={close} title={title} description={description} size={size}>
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
