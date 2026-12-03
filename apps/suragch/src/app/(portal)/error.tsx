"use client";

import { Button } from "@eam/ui";
import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client-error";

export default function PortalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError(error), [error]);
  return (
    <div className="py-16 text-center">
      <h1 className="text-xl font-semibold">Ачаалж чадсангүй</h1>
      <p className="mt-2 text-sm text-ink-muted">Сүлжээгээ шалгаад дахин оролдоно уу. Алдааг автоматаар бүртгэсэн.</p>
      <Button className="mt-6" onClick={reset}>
        Дахин оролдох
      </Button>
    </div>
  );
}
