"use client";

import { cn } from "@eam/ui";
import {
  BookOpen,
  Building2,
  CalendarDays,
  CircleHelp,
  ClipboardList,
  GraduationCap,
  LayoutGrid,
  Plus,
  ReceiptText,
  Settings,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { NavIcon, NavItem } from "@/lib/nav";
import { DialogButton, DialogLink } from "./dialog";
import { RAIL_LABEL } from "./rail-label";

const ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutGrid,
  office: Building2,
  schedule: CalendarDays,
  groups: UsersRound,
  students: GraduationCap,
  teachers: Users,
  leads: UserPlus,
  finance: Wallet,
  courses: BookOpen,
  settings: Settings,
};

const isActive = (pathname: string, href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

/** A 44px row: the icon sits centred in the narrow rail and stays put while the label appears beside it. */
const RAIL_ROW = cn(
  "flex h-11 w-full items-center gap-3 overflow-hidden rounded-xl px-[11px] text-[15px] text-ink transition-colors hover:bg-sunken",
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
);

/** Rail navigation: icons, with their names shown when the rail widens on hover. */
export function RailLinks({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <li key={item.href} className="shrink-0">
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(RAIL_ROW, active && "bg-accent-soft font-medium text-accent hover:bg-accent-soft")}
            >
              <Icon className="size-[22px] shrink-0" strokeWidth={1.6} aria-hidden />
              <span className={RAIL_LABEL}>{item.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export type QuickAction = { href: string; label: string; hint: string; icon: "student" | "payment" | "group" | "lead" | "task" | "expense" };

const ACTION_ICONS: Record<QuickAction["icon"], LucideIcon> = {
  student: GraduationCap,
  payment: Wallet,
  group: UsersRound,
  lead: UserPlus,
  task: ClipboardList,
  expense: ReceiptText,
};

/** The round green + button: one place to start anything new. Each choice opens its own dialog. */
export function QuickCreate({ actions, compact = false }: { actions: QuickAction[]; compact?: boolean }) {
  return (
    <DialogButton
      title="Шинээр нэмэх"
      description="Юу бүртгэх вэ?"
      size="md"
      label={<span className={compact ? "sr-only" : cn(RAIL_LABEL, "text-[15px] font-medium")}>Шинээр нэмэх</span>}
      icon={<Plus className={cn("shrink-0", compact ? "size-5" : "size-6")} strokeWidth={2} aria-hidden />}
      triggerClassName={cn(
        "shrink-0 cursor-pointer rounded-full bg-accent text-white shadow-[0_6px_16px_-6px_rgb(16_163_127/0.7)] transition-colors hover:bg-accent-strong",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        // In the rail the circle stretches into a pill with its name when the rail widens.
        compact ? "grid size-9 place-items-center" : "flex h-12 w-full items-center gap-3 overflow-hidden px-3",
      )}
    >
      <ul className="grid gap-2 sm:grid-cols-2">
        {actions.map((a) => {
          const Icon = ACTION_ICONS[a.icon];
          return (
            <li key={a.href}>
              <DialogLink
                href={a.href}
                className={cn(
                  "flex h-full items-start gap-3 rounded-xl border border-line p-4 transition-colors hover:border-accent/40 hover:bg-accent-soft/50",
                  "focus-visible:outline-2 focus-visible:outline-accent",
                )}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent-soft text-accent">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span>
                  <span className="block text-[15px] font-medium text-ink">{a.label}</span>
                  <span className="block text-[13px] text-ink-muted">{a.hint}</span>
                </span>
              </DialogLink>
            </li>
          );
        })}
      </ul>
    </DialogButton>
  );
}

/** Short how-to for staff who are new to the system. */
export function HelpButton() {
  return (
    <DialogButton
      title="Хэрхэн ашиглах вэ"
      size="md"
      label={<span className={RAIL_LABEL}>Тусламж</span>}
      icon={<CircleHelp className="size-[22px] shrink-0" strokeWidth={1.6} aria-hidden />}
      triggerClassName={cn(RAIL_ROW, "cursor-pointer")}
    >
      <ol className="flex list-decimal flex-col gap-3 pl-5 text-[15px] leading-relaxed text-ink">
        <li>
          Шинээр юу ч бүртгэхдээ зүүн дээд талын <b className="text-accent">ногоон +</b> товчийг дарна: суралцагч, төлбөр, анги, элсэлтийн хүсэлт, даалгавар.
        </li>
        <li>Хуваарь эсвэл хянах самбар дээрх хичээл дээр дарахад ирц бүртгэх цонх нээгдэнэ. Хадгалахад хичээл “орсон” болно.</li>
        <li>Суралцагчийн нэр дээр дарахад түүний анги, ирц, төлбөр, шалгалтын оноо нэг дор харагдана.</li>
        <li>Хуанлийн өдөр дээр дарахад тухайн өдрийн хичээл, даалгавар, холбогдох хүсэлтүүд гарна.</li>
        <li>Цонхыг Esc товч эсвэл гадна талд нь дарж хаана.</li>
      </ol>
    </DialogButton>
  );
}
