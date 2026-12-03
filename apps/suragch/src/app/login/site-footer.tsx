import Link from "next/link";
import { Logo } from "@/components/brand";
import { Contacts } from "@/components/contacts";
import { ACADEMY } from "@/lib/academy";

const link = "rounded-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

export function SiteFooter() {
  return (
    <footer id="contact" className="scroll-mt-[72px] bg-accent text-white lg:scroll-mt-[88px]">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-20 lg:py-20">
        <Logo onBlue className="size-32 lg:size-52" sizes="208px" />
        <div>
          <h2 className="mb-6 text-[18px] font-semibold text-accent-quiet">Холбоо барих</h2>
          <Contacts large />
        </div>
      </div>
      <div className="border-t border-white/20">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-6 text-[14px] sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-accent-quiet">
            <span className="font-semibold text-white">{ACADEMY.nameMn}.</span> Платформыг зөвхөн танхимын ангийн сурагчид ашиглана.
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
