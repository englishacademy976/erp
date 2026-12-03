import { cn, focusRing } from "@eam/ui";
import Link from "next/link";
import { Logo } from "@/components/brand";
import { Contacts } from "@/components/contacts";
import { ACADEMY } from "@/lib/academy";

const link = cn("rounded-sm underline-offset-4 hover:underline", focusRing);

export function SiteFooter() {
  return (
    <footer id="contact" className="scroll-mt-[72px] bg-surface text-ink lg:scroll-mt-[88px]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-20 lg:py-20">
        <Logo className="size-32 lg:size-52" sizes="208px" />
        <div>
          <h2 className="mb-6 text-[18px] font-semibold text-ink-muted">Холбоо барих</h2>
          <Contacts />
        </div>
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-6 text-[14px] sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-ink-muted">
            <span className="font-semibold text-ink">{ACADEMY.nameMn}.</span> Платформыг зөвхөн танхимын ангийн сурагчид ашиглана.
          </p>
          <p className="flex gap-6 font-medium">
            <a href="#sign-in" className={link}>
              Нэвтрэх
            </a>
            <Link href="/forgot-password" className={link}>
              Нууц үг сэргээх
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
