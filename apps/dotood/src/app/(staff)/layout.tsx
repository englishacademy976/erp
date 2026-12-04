import { roleLabels } from "@eam/db";
import { buttonClasses, cn, focusRing } from "@eam/ui";
import { Menu, Settings } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { DialogButton } from "@/components/dialog";
import { AccountSearch } from "@/components/engineer-nav";
import { EngineerBar, EngineerSidebar, EngineerTabs } from "@/components/engineer-shell";
import { AcademyMark, Logo } from "@/components/logo";
import { HelpButton, QuickCreate, RailLinks, type QuickAction } from "@/components/rail";
import { RAIL_LABEL } from "@/components/rail-label";
import { SignOutButton } from "@/components/sign-out-button";
import { TeacherSidebar, TeacherTabs } from "@/components/teacher-shell";
import { Toaster } from "@/components/toaster";
import { hasRole, requireAccount, type AppRole } from "@/lib/auth";
import { initials } from "@/lib/initials";
import { navFor } from "@/lib/nav";

/**
 * The app shell from the reference design: a narrow white icon rail (logo, green +, sections, help and settings, avatar)
 * and the page area, whose header bar each page draws itself (PageHeader). `modal` is the parallel route that shows
 * intercepted pages (new student, payment, a lesson's register, a calendar day...) as dialogs over the current page.
 *
 * Teachers and the engineer get a full sidebar instead of the rail, and a tab bar on phones. The layout cannot wait for
 * the session, so the `sidebar:` variant (globals.css) restyles the same shell once it knows.
 */
export default function AppLayout({ children, modal }: LayoutProps<"/">) {
  return (
    <Toaster>
      <div
        className={cn(
          "shell min-h-dvh md:grid md:grid-cols-[88px_minmax(0,1fr)] xl:grid-cols-[104px_minmax(0,1fr)]",
          "md:sidebar:grid-cols-[232px_minmax(0,1fr)] lg:sidebar:grid-cols-[264px_minmax(0,1fr)]",
        )}
      >
        {/* The grid column stays icon-wide; the panel inside widens over the page on hover (rail-open, globals.css). */}
        <aside className="sticky top-0 z-30 hidden h-dvh md:block">
          <div
            className={cn(
              "rail absolute inset-y-0 left-0 flex w-full flex-col overflow-hidden border-r border-line bg-surface",
              "console:inset-y-3 console:left-3 console:w-[calc(100%-0.75rem)] console:rounded-xl console:border console:shadow-(--shadow-card)",
              "transition-[width,box-shadow] duration-200 ease-out",
              "rail-open:w-60 rail-open:shadow-[12px_0_32px_-16px_rgb(17_17_20/0.28)] rail-open:delay-100",
            )}
          >
            <Link
              href="/"
              aria-label="Хянах самбар"
              className={cn(
                "flex h-[78px] shrink-0 items-center gap-3 border-b border-line px-[26px] xl:px-[34px] sidebar:px-5 console:hidden",
                "focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent",
              )}
            >
              <Logo />
              <span className="hidden min-w-0 leading-tight sidebar:block">
                <span className="block truncate text-[15px] font-semibold text-ink">Англи Хэлний Академи</span>
                <span className="block truncate text-[12px] text-ink-muted">Багшийн хэсэг</span>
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
              <span className="console:hidden">
                <Logo />
              </span>
              <AcademyMark className="hidden size-10 console:grid" />
            </Link>
            <Suspense fallback={null}>
              <MobileNav />
            </Suspense>
          </header>
          <main className="px-4 pb-10 sm:px-6 lg:px-8 max-md:sidebar:pb-28">
            <div className="hidden h-[76px] items-center md:console:flex">
              <Suspense fallback={null}>
                <EngineerBar />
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

async function Rail() {
  // The shell never redirects: pages decide (the engineer's own account page must still render).
  const user = await requireAccount();
  if (user.role === "teacher") return <TeacherSidebar user={user} />;
  if (user.role === "engineer") return <EngineerSidebar user={user} />;
  const items = navFor(user).filter((item) => item.icon !== "settings");
  return (
    <>
      {/* Side padding keeps every icon centred in the narrow rail and in place while it widens. */}
      <div className="flex min-h-0 flex-1 [scrollbar-width:none] flex-col overflow-x-hidden overflow-y-auto pt-6">
        {quickActions(user.role).length ? (
          <div className="px-5 xl:px-7">
            <QuickCreate actions={quickActions(user.role)} />
          </div>
        ) : null}
        <nav aria-label="Үндсэн цэс" className="mt-7 px-[22px] xl:px-[30px]">
          <RailLinks items={items} />
        </nav>
        <div className="mt-auto flex flex-col gap-1.5 px-[22px] pt-6 pb-4 xl:px-[30px]">
          <HelpButton />
          <RailLinks items={[{ href: hasRole(user.role, ["admin"]) ? "/settings" : "/account", label: "Тохиргоо", icon: "settings" }]} />
        </div>
      </div>
      <div className="flex h-[88px] shrink-0 items-center border-t border-line px-[22px] xl:h-[104px] xl:px-[30px]">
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
        <Link href="/account" className={buttonClasses({ variant: "secondary" })}>
          <Settings aria-hidden />
          Миний бүртгэл
        </Link>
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
      {quickActions(user.role).length ? <QuickCreate actions={quickActions(user.role)} compact /> : null}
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
              <Link href={item.href} className="block rounded-xl border border-line px-3 py-3 text-[15px] hover:bg-sunken">
                {item.label}
              </Link>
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
    <div className="flex flex-1 flex-col items-center gap-3 pt-6 sidebar:items-stretch sidebar:px-4 sidebar:pt-5 console:pt-24" aria-hidden>
      <span className="size-12 rounded-full bg-accent/80 sidebar:h-11 sidebar:w-full" />
      <span className="mt-6 flex flex-col gap-3">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="size-11 rounded-xl bg-sunken sidebar:w-full" />
        ))}
      </span>
    </div>
  );
}
