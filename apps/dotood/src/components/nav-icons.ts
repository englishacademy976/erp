import {
  BookOpen,
  Bug,
  Building2,
  CalendarDays,
  CircleUserRound,
  ClipboardList,
  Clock3,
  Database,
  GraduationCap,
  History,
  KeyRound,
  LayoutGrid,
  Presentation,
  Settings,
  TicketsPlane,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { NavIcon, NavItem } from "@/lib/nav";

export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutGrid,
  office: Building2,
  schedule: CalendarDays,
  allocation: Presentation,
  transfers: TicketsPlane,
  groups: UsersRound,
  homework: ClipboardList,
  students: GraduationCap,
  teachers: Users,
  hours: Clock3,
  leads: UserPlus,
  finance: Wallet,
  courses: BookOpen,
  settings: Settings,
  access: KeyRound,
  errors: Bug,
  audit: History,
  database: Database,
  account: CircleUserRound,
};

/** Whether a menu entry is the page being shown (or, unless it is `exact`, a page below it). */
export const isCurrent = (pathname: string, { href, exact }: Pick<NavItem, "href" | "exact">) =>
  pathname === href || (!exact && href !== "/" && pathname.startsWith(`${href}/`));
