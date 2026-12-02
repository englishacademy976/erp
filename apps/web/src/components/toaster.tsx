"use client";

import { CircleCheck } from "lucide-react";
import { createContext, use, useCallback, useState, type ReactNode } from "react";

type Toast = { id: number; message: string };
const ToastContext = createContext<((message: string) => void) | null>(null);

/** Shows a short confirmation in the corner, e.g. after a dialog saves and closes. */
export function useToast() {
  return use(ToastContext) ?? (() => {});
}

export function Toaster({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const show = useCallback((message: string) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-2), { id, message }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3500);
  }, []);

  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed right-4 bottom-4 z-[60] flex flex-col items-end gap-2">
        {toasts.map((t) => (
          <p key={t.id} className="flex animate-dialog-in items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm text-white shadow-lg" role="status">
            <CircleCheck className="size-4 text-accent" aria-hidden />
            {t.message}
          </p>
        ))}
      </div>
    </ToastContext>
  );
}
