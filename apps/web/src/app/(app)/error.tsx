"use client";

import { Button } from "@eam/ui";

/** Shown when a page's data fails to load (network, permissions, a database error). */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-xl font-semibold">Мэдээлэл ачаалж чадсангүй</h1>
      <p className="mt-2 text-sm text-ink-muted">Сүлжээ эсвэл өгөгдлийн сангийн алдаа гарлаа. Дахин оролдоод болохгүй бол админд дараах кодыг хэлнэ үү.</p>
      <p className="tabular mt-3 text-xs text-ink-faint">{error.digest ?? error.message}</p>
      <Button className="mt-6" onClick={reset}>
        Дахин оролдох
      </Button>
    </div>
  );
}
