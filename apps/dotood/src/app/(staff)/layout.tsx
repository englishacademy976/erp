import { roleLabels } from "@eam/db";
import { buttonClasses, cn, focusRing } from "@eam/ui";
import { Menu, Settings } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { DialogButton, DialogLink } from "@/components/dialog";
import { AccountSearch } from "@/components/engineer-nav";
import { DirectorRail } from "@/components/director-rail";
import { EngineerBar, EngineerSidebar, EngineerTabs } from "@/components/engineer-shell";
import { AcademyMark, Logo } from "@/components/logo";
import { HelpButton, QuickCreate, RailLinks, type QuickAction } from "@/components/rail";
import { RAIL_LABEL, RAIL_PAD } from "@/components/rail-label";
import { SignOutButton } from "@/components/sign-out-button";
import { TeacherBar, TeacherRail, TeacherTabs } from "@/components/teacher-shell";
import { Toaster } from "@/components/toaster";
import { hasRole, requireAccount, type AppRole } from "@/lib/auth";
import { initials } from "@/lib/initials";
import { navFor } from "@/lib/nav";

/**
 * The app shell from the reference design: a narrow white icon rail (logo, green +, sections, help and settings, avatar)
 * and the page area, whose header bar each page draws itself (PageHeader). `modal` is the parallel route that shows
 * intercepted pages (new student, payment, a lesson's register, a calendar day...) as dialogs over the current page.
 *
 * The director's and the engineer's rails stay open. Teachers and the engineer also get a bar over the page, and a tab bar on
 * phones. The layout cannot wait for the session, so variants in globals.css restyle the same shell once it knows.
 */
export default function AppLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <Toaster>
      <div className="shell min-h-dvh md:grid md:grid-cols-[var(--rail)_minmax(0,1fr)]">
        {/* The grid column stays icon-wide; the panel inside widens over the page on hover (rail-open, globals.css). */}
        <aside className="sticky top-0 z-30 hidden h-dvh md:block">
          <div
            className={cn(
              "rail absolute inset-y-0 left-0 flex w-full flex-col overflow-hidden border-r border-line bg-surface teacher:border-r-0",
              "transition-[width,box-shadow] duration-200 ease-out",
              "rail-open:w-60 rail-open:shadow-[12px_0_32px_-16px_rgb(17_17_20/0.28)] rail-open:delay-100 teacher:rail-open:w-64",
            )}
          >
            <Link
              href="/"
              aria-label="Хянах самбар"
              className={cn(
                "flex h-[78px] shrink-0 items-center gap-3 border-b border-line px-[calc((var(--rail)-36px)/2)]",
                "director:px-6 console:hidden teacher:border-b-0",
                "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent",
              )}
            >
              <span className="shrink-0 teacher:hidden">
                <Logo />
              </span>
              <AcademyMark className="hidden size-9 teacher:grid" />
              <span
                className={cn(
                  RAIL_LABEL,
                  "hidden text-[13px] font-semibold text-ink director:block director:leading-snug director:whitespace-normal teacher:block",
                )}
              >
                Англи Хэлний Академи
              </span>
            </Link>
            <Suspense fallback={<RailSkeleton />}>
              <Rail />
            </Suspense>
          </div>
        </aside>

        <div className="min-w-0">
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 md:hidden">
            <Link href="/" aria-label="Хянах самбар">
              <span className="topbar:hidden">
                <Logo />
              </span>
              <AcademyMark className="hidden size-10 topbar:grid" />
            </Link>
            <Suspense fallback={null}>
              <MobileNav />
            </Suspense>
          </header>
          <main className="px-4 pb-10 sm:px-6 lg:px-8 max-md:topbar:pb-28">
            <div className="hidden h-[76px] items-center md:topbar:flex">
              <Suspense fallback={null}>
                <TopBar />
              </Suspense>
            </div>
            {children}
          </main>
        </div>
        <Suspense fallback={null}>
          <TeacherTabs />
        </Suspense>
        <Suspense fallback={null}>
          <EngineerTabs />
        </Suspense>
      </div>
      {/*
        The dialog slot gets its own boundary. Without it, rendering the slot on a navigation into this layout (e.g. right
        after sign-in) counts as uncached data outside <Suspense>, and Next.js flags every page as not instant.
        Each intercepted dialog streams its content inside its own boundaries; with no dialog the slot renders nothing.
      */}
      <Suspense fallback={null}>{modal}</Suspense>
    </Toaster>
  );
}

function quickActions(role: AppRole): QuickAction[] {
  const all: (QuickAction & { roles: AppRole[] })[] = [
    { href: "/students/new", label: "Суралцагч", hint: "Шинэ суралцагч бүртгэх", icon: "student", roles: ["admin", "manager", "info"] },
    { href: "/finance/payments/new", label: "Төлбөр", hint: "Сургалтын төлбөр авах", icon: "payment", roles: ["admin", "manager"] },
    { href: "/groups/new", label: "Анги", hint: "Шинэ анги нээж хуваарь үүсгэх", icon: "group", roles: ["admin", "manager", "teacher"] },
    { href: "/leads/new", label: "Элсэлтийн хүсэлт", hint: "Сонирхогчийн утсыг тэмдэглэх", icon: "lead", roles: ["admin", "manager", "info"] },
    { href: "/finance/expenses/new", label: "Зардал", hint: "Түрээс, материал, бусад", icon: "expense", roles: ["admin"] },
    { href: "/teacher/homework/new", label: "Гэрийн даалгавар", hint: "Нэг эсвэл хэд хэдэн ангид", icon: "homework", roles: ["teacher"] },
    { href: "/tasks/new", label: "Хийх ажил", hint: "Өөртөө эсвэл хамтрагчдаа", icon: "task", roles: ["admin", "manager", "info", "teacher"] },
  ];
  return all.filter((a) => hasRole(role, a.roles));
}

/** The bar over the page, for the two roles that have one. */
async function TopBar() {
  const user = await requireAccount();
  if (user.role === "engineer") return <EngineerBar user={user} />;
  if (user.role === "teacher") return <TeacherBar user={user} create={<QuickCreate actions={quickActions(user.role)} look="square" />} />;
  return null;
}

async function Rail() {
  // The shell never redirects: pages decide (the engineer's own account page must still render).
  const user = await requireAccount();
  if (user.role === "teacher") return <TeacherRail user={user} />;
  if (user.role === "engineer") return <EngineerSidebar user={user} />;
  if (user.role === "director") return <DirectorRail user={user} account={<UserMenu name={user.fullName} email={user.email} role={roleLabels[user.role]} />} />;
  const items = navFor(user).filter((item) => item.icon !== "settings");
  return (
    <>
      {/* Side padding keeps every icon centred in the narrow rail and in place while it widens. */}
      <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col overflow-x-hidden overflow-y-auto pt-6">
        {quickActions(user.role).length ? (
          <div className="px-[calc((var(--rail)-48px)/2)]">
            <QuickCreate actions={quickActions(user.role)} />
          </div>
        ) : null}
        <nav aria-label="Үндсэн цэс" className={cn("mt-7", RAIL_PAD)}>
          <RailLinks items={items} />
        </nav>
        <div className={cn("mt-auto flex flex-col gap-1.5 pt-6 pb-4", RAIL_PAD)}>
          <HelpButton />
          <RailLinks items={[{ href: hasRole(user.role, ["admin"]) ? "/settings" : "/account", label: "Тохиргоо", icon: "settings" }]} />
        </div>
      </div>
      <div className={cn("flex h-(--rail) shrink-0 items-center border-t border-line", RAIL_PAD)}>
        <UserMenu name={user.fullName} email={user.email} role={roleLabels[user.role]} />
      </div>
    </>
  );
}

function UserMenu({ name, email, role }: { name: string; email: string; role: string }) {
  return (
    <DialogButton
      title={name}
      description={`${role}, ${email}`}
      size="sm"
      label={
        <span className={cn(RAIL_LABEL, "leading-tight")}>
          <span className="block truncate text-[14px] font-medium text-ink">{name}</span>
          <span className="block truncate text-[12px] text-ink-muted">{role}</span>
        </span>
      }
      icon={
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-[15px] font-semibold text-white">
          {initials(name)}
        </span>
      }
      triggerClassName={cn("flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-full text-left", focusRing)}
    >
      <div className="flex flex-wrap items-center gap-3">
        <DialogLink href="/account" className={buttonClasses({ variant: "secondary" })}>
          <Settings aria-hidden />
          Миний бүртгэл
        </DialogLink>
        <SignOutButton />
      </div>
    </DialogButton>
  );
}

async function MobileNav() {
  const user = await requireAccount();
  const items = navFor(user);
  return (
    <div className="flex min-w-0 items-center gap-2">
      {user.role === "engineer" ? <AccountSearch /> : null}
      {quickActions(user.role).length ? <QuickCreate actions={quickActions(user.role)} look="compact" /> : null}
      <DialogButton
        title="Цэс"
        size="sm"
        label={<span className="sr-only">Цэс</span>}
        icon={<Menu className="size-5" aria-hidden />}
        triggerClassName="grid size-9 cursor-pointer place-items-center rounded-full text-ink hover:bg-sunken"
      >
        <ul className="grid grid-cols-2 gap-2">
          {items.map((item) => (
            <li key={item.href}>
              <DialogLink href={item.href} className="block rounded-xl border border-line px-3 py-3 text-[15px] hover:bg-sunken">
                {item.label}
              </DialogLink>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-line pt-4">
          <SignOutButton />
        </div>
      </DialogButton>
    </div>
  );
}

function RailSkeleton() {
  return (
    <div className="flex flex-1 flex-col items-center gap-3 pt-6 console:items-stretch console:px-4 console:pt-24 teacher:pt-2" aria-hidden>
      <span className="size-12 rounded-full bg-accent/80 director:hidden topbar:hidden" />
      <span className="mt-6 flex flex-col gap-3 director:mt-0 topbar:mt-0">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="size-11 rounded-xl bg-sunken director:w-52 console:w-full" />
        ))}
      </span>
    </div>
  );
}
