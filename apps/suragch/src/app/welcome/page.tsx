import { buttonClasses } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { saveProfile } from "@/app/(portal)/me/actions";
import { AuthShell } from "@/components/auth-shell";
import { DetailsForm } from "@/components/details-form";
import { ProfileForm } from "@/components/forms";
import { Loading } from "@/components/page";
import { PhoneForm } from "@/components/phone-form";
import { getCourses, readMe } from "@/lib/data";
import { saveDetails, saveFirstPhone } from "./actions";

export const metadata: Metadata = { title: "Тавтай морил" };

/** A student's first visit: they say who they are, once, and go on to their class. Also where the office's one-time link lands. */
export default function WelcomePage() {
  return (
    <Suspense
      fallback={
        <AuthShell title="Тавтай морил!">
          <Loading className="h-80" />
        </AuthShell>
      }
    >
      <Welcome />
    </Suspense>
  );
}

async function Welcome() {
  const [{ user, me }, courses] = await Promise.all([readMe(), getCourses()]);
  if (me?.details_needed) {
    const group = courses.find((c) => c.enrollment_status === "active")?.group_code;
    return (
      <AuthShell title="Тавтай морил!" description={`${group ? `Таны анги: ${group}. ` : ""}Өөрийнхөө мэдээллийг нэг удаа оруулаарай.`}>
        {/* A student added by Gmail has no name yet, only the first part of the address. */}
        <DetailsForm action={saveDetails} lastName={me.last_name} firstName={me.last_name ? me.first_name : ""} phone={me.phone} />
      </AuthShell>
    );
  }
  if (me?.phone_needed) {
    return (
      <AuthShell title="Утасны дугаараа оруулаарай" description="Сургалтын алба энэ дугаараар тантай холбогдоно. Дараа нь Профайл хэсгээс сольж болно.">
        <PhoneForm action={saveFirstPhone} submitLabel="Хадгалаад үргэлжлүүлэх" />
      </AuthShell>
    );
  }
  return (
    <AuthShell title={`Тавтай морил, ${me?.first_name ?? user.fullName}!`} description="Өдрийн 50 үг, багшийн даалгавар, хуваарь, ахиц бүгд энд байна.">
      <div className="flex flex-col gap-6">
        {me && !me.profile_completed ? <ProfileForm action={saveProfile} defaults={me} submitLabel="Хадгалаад +30 XP авах" /> : null}
        <Link href="/" className={buttonClasses({ variant: "secondary", className: "h-12 text-[16px]" })}>
          Платформд орох
        </Link>
      </div>
    </AuthShell>
  );
}
