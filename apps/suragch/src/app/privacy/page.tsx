import { cn, focusRing } from "@eam/ui";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Brand } from "@/components/brand";
import { ACADEMY } from "@/lib/academy";

export const metadata: Metadata = { title: "Нууцлалын бодлого" };

const link = cn("rounded-sm font-medium text-accent underline-offset-4 hover:underline", focusRing);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-[18px] font-semibold text-ink">{title}</h2>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </section>
  );
}

/** Public: Google's sign-in page links here. Keep it true to what the database stores and who can read it. */
export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-5 py-10 text-[16px] leading-relaxed text-ink">
      <Link href="/login" className={cn("inline-block", focusRing)}>
        <Brand />
      </Link>
      <h1 className="mt-10 text-[30px] leading-tight font-bold tracking-[-0.02em] text-accent">Нууцлалын бодлого</h1>
      <p className="mt-3">{ACADEMY.name} энэ платформыг танхимын ангийн сурагчдадаа зориулж ажиллуулдаг.</p>

      <Section title="Ямар мэдээлэл хадгалдаг вэ">
        <p>Элсэхэд болон анх нэвтрэхэд өгсөн мэдээлэл: овог нэр, нас, хүйс, төрсөн огноо, утас, имэйл, асран хамгаалагчийн нэр, утас.</p>
        <p>Сургалтын мэдээлэл: анги, хуваарь, ирц, даалгавар, шалгалтын дүн, XP оноо, сургалтын төлбөрийн бүртгэл.</p>
        <p>Платформ дээр өөрөө бичсэн зүйл: хоч нэр, зорилго, сонирхол, хүсэлт. Зураг оруулахгүй, бэлэн дүрснээс сонгоно.</p>
      </Section>

      <Section title="Google-ээр нэвтрэхэд">
        <p>Google-ээс таны нэр, имэйл, профайлын зургийн холбоос ирнэ. Бид үүнийг зөвхөн таныг таньж нэвтрүүлэхэд ашиглана.</p>
        <p>Таны захидал, файл, харилцагчдыг харах эрх бидэнд байхгүй.</p>
      </Section>

      <Section title="Хэн харах вэ">
        <p>Академийн багш, ажилтнууд ажилдаа хэрэгтэй хэсгийг нь харна.</p>
        <p>Ангийнхан XP жагсаалтад зөвхөн хоч нэр, эсвэл нэр ба овгийн эхний үсгийг харна. Үүнийг профайлаасаа унтрааж болно.</p>
        <p>Бид мэдээллийг зардаггүй, сурталчилгаанд ашигладаггүй.</p>
      </Section>

      <Section title="Хаана хадгалдаг вэ">
        <p>Мэдээллийг Supabase, Vercel компанийн Япон дахь серверт хадгалж, боловсруулдаг.</p>
      </Section>

      <Section title="Засуулах, устгуулах">
        <p>
          Мэдээллээ харах, засуулах, устгуулах бол сургалтын албанд хандана уу:{" "}
          <a href={`tel:+976${ACADEMY.phone.replace("-", "")}`} className={link}>
            {ACADEMY.phone}
          </a>{" "}
          эсвэл{" "}
          <a href={ACADEMY.facebook} target="_blank" rel="noopener noreferrer" className={link}>
            Facebook
          </a>
          .
        </p>
      </Section>

      <p className="mt-10 text-[14px] text-ink-muted">Шинэчилсэн: 2026 оны 12-р сарын 4</p>
    </main>
  );
}
