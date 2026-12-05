import type { Metadata } from "next";
import { Suspense } from "react";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { PhoneForm } from "@/components/phone-form";
import { showPhone } from "@/lib/show-phone";
import { getMe } from "@/lib/data";
import { savePhone } from "../actions";

export const metadata: Metadata = { title: "Утасны дугаар" };

/** The student's own number: the one the training office calls. Changing it here changes it for the office too. */
export default function PhonePage() {
  return (
    <>
      <PageHeader title="Утасны дугаар" description="Сургалтын алба энэ дугаараар тантай холбогдоно" back={{ href: "/me", label: "Профайл" }} />
      <Suspense fallback={<Loading className="h-64" />}>
        <Phone />
      </Suspense>
    </>
  );
}

async function Phone() {
  const { me } = await getMe();
  if (!me) return <NotLinked />;
  return (
    <div className="max-w-xl">
      <Card>
        {me.phone ? (
          <p className="mb-5 text-[14px] text-ink-muted">
            Одоогийн дугаар: <span className="font-semibold tracking-wide text-ink">+976 {showPhone(me.phone)}</span>
          </p>
        ) : null}
        <PhoneForm action={savePhone} phone={me.phone} submitLabel="Дугаар солих" hint="Шинэ дугаараа бичээд хадгална уу. Сургалтын албанд шууд солигдоно." />
      </Card>
    </div>
  );
}
