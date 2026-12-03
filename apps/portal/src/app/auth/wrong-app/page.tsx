import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Буруу хаяг" };

const erpUrl = process.env.NEXT_PUBLIC_ERP_URL;

/** Staff accounts signed in to the student portal land here: their place is the ERP. */
export default function WrongAppPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <Brand />
      <h1 className="mt-10 text-xl font-semibold">Энэ портал сурагч, эцэг эхэд зориулагдсан</h1>
      <p className="mt-2 text-sm text-ink-muted">Ажилтнууд сургалтын удирдлагын системээр (ERP) ажиллана.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {erpUrl ? (
          <a href={erpUrl} className="text-[15px] font-medium text-accent hover:text-accent-strong">
            ERP руу очих
          </a>
        ) : null}
        <SignOutButton />
      </div>
    </main>
  );
}
