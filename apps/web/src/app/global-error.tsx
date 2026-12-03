"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client-error";

/** Last-resort error page when the root layout itself fails. It replaces the whole document, so styles are inline. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => reportClientError(error), [error]);
  return (
    <html lang="mn">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#f7f7f8", color: "#111114" }}>
        <title>Алдаа гарлаа | EAM ERP</title>
        <main style={{ maxWidth: 420, margin: "96px auto", padding: "0 16px", textAlign: "center" }}>
          <h1 style={{ fontSize: 20, fontWeight: 600 }}>Систем түр ажиллахгүй байна</h1>
          <p style={{ fontSize: 14, color: "#6b6b76" }}>Алдааг автоматаар бүртгэсэн. Хэсэг хүлээгээд дахин оролдоно уу.</p>
          {error.digest ? <p style={{ fontSize: 12, color: "#a1a1aa" }}>{error.digest}</p> : null}
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, padding: "8px 20px", borderRadius: 999, border: 0, background: "#10a37f", color: "#fff", fontSize: 14, cursor: "pointer" }}
          >
            Дахин оролдох
          </button>
        </main>
      </body>
    </html>
  );
}
