import type { Metadata } from "next";
import { Brand } from "@/components/brand";

export const metadata: Metadata = { title: "Тохиргоо дутуу" };

const VARS = [
  { name: "NEXT_PUBLIC_SUPABASE_URL", note: "Supabase төслийн URL" },
  { name: "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", note: "Publishable key (sb_publishable_…)" },
  { name: "SUPABASE_SECRET_KEY", note: "Secret key, зөвхөн сервер дээр (хэрэглэгч урих)" },
];

/** Shown by the proxy when the Supabase variables are missing, instead of a crash. */
export default function SetupPage() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <Brand />
      <h1 className="mt-10 text-display font-semibold">Supabase тохиргоо дутуу байна</h1>
      <p className="mt-3 text-sm text-ink-muted">
        Доорх орчны хувьсагчдыг <code className="rounded bg-sunken px-1">apps/dotood/.env.local</code> файлд, эсвэл Vercel төслийн Environment Variables хэсэгт
        нэмээд серверийг дахин эхлүүлнэ үү.
      </p>
      <ul className="mt-6 divide-y divide-line rounded-[10px] border border-line bg-surface">
        {VARS.map((v) => (
          <li key={v.name} className="px-4 py-3">
            <code className="text-[13px] font-medium">{v.name}</code>
            <p className="text-[13px] text-ink-muted">{v.note}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
