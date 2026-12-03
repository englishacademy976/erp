import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Буруу хаяг" };

const portalUrl = process.env.NEXT_PUBLIC_PORTAL_URL;

/** Students and parents who sign in to the staff ERP land here: their place is the student portal. */
export default function WrongAppPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Brand />
      <h1 className="mt-10 text-xl font-semibold">Энэ хэсэг ажилтнуудад зориулагдсан</h1>
      <p className="mt-2 text-sm text-ink-muted">Сурагч, эцэг эх өөрийн хуваарь, ирц, дүн, төлбөрөө сурагчийн порталаас харна.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {portalUrl ? (
          <a href={portalUrl} className="text-[15px] font-medium text-accent hover:text-accent-strong">
            Сурагчийн портал руу очих
          </a>
        ) : null}
        <SignOutButton />
      </div>
    </main>
  );
}
