"use client";

import { Button } from "@eam/ui";
import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client-error";

/** Shown when a page fails (network, permissions, a database error). The details go to the engineer's error log. */
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError(error), [error]);
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <h1 className="text-xl font-semibold">Мэдээлэл ачаалж чадсангүй</h1>
      <p className="mt-2 text-sm text-ink-muted">
        Сүлжээ эсвэл системийн алдаа гарлаа. Алдааг автоматаар бүртгэсэн. Дахин оролдоод болохгүй бол дараах кодыг хэлнэ үү.
      </p>
      {error.digest ? <p className="tabular mt-3 text-xs text-ink-faint">{error.digest}</p> : null}
      <Button className="mt-6" onClick={reset}>
        Дахин оролдох
      </Button>
    </div>
  );
}
