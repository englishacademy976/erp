import { formatNumber, levelLabels } from "@eam/db";
import { buttonClasses, cn, focusRingInset } from "@eam/ui";
import {
  CalendarDays,
  CalendarOff,
  ChevronRight,
  Download,
  FileText,
  Inbox,
  LifeBuoy,
  Phone,
  ShieldCheck,
  TrendingUp,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Card, Loading, NotLinked, PageHeader } from "@/components/page";
import { showPhone } from "@/lib/show-phone";
import { SignOutButton } from "@/components/sign-out-button";
import { Avatar, LevelBar } from "@/components/visuals";
import { getMe, getRequests } from "@/lib/data";

export const metadata: Metadata = { title: "Профайл" };

export default function MePage() {
  return (
    <>
      <PageHeader title="Профайл ба тохиргоо" />
      <Suspense fallback={<Loading className="h-[480px]" />}>
        <Me />
      </Suspense>
    </>
  );
}

async function Me() {
  const [{ user, me }, requests] = await Promise.all([getMe(), getRequests()]);
  const pending = requests.filter((r) => r.status === "pending").length;

  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-6">
      <div className="flex flex-col gap-4 lg:sticky lg:top-10">
        {me ? (
          <Card>
            <div className="flex flex-col items-center text-center">
              <Avatar avatar={me.avatar} className="size-20 text-[42px]" />
              <p className="mt-3 text-[19px] font-semibold text-ink">
                {me.last_name} {me.first_name}
              </p>
              {me.nickname ? <p className="text-[14px] text-ink-muted">{me.nickname}</p> : null}
              <p className="mt-2 text-[13px] text-ink-muted">
                {me.code}
                {me.branch ? `, ${me.branch}` : ""}
                {me.level ? `, ${levelLabels[me.level]}` : ""}
              </p>
              {me.phone ? <p className="mt-1 text-[13px] tracking-wide text-ink-muted">+976 {showPhone(me.phone)}</p> : null}
            </div>
            <div className="mt-5 border-t border-line pt-4">
              <p className="flex items-baseline justify-between text-[14px]">
                <span className="font-semibold text-ink">
                  {me.xp_level}-р түвшин, {me.xp_title}
                </span>
                <span className="font-semibold text-ink">{formatNumber(me.xp)} XP</span>
              </p>
              <div className="mt-2">
                <LevelBar xp={me.xp} levelMin={me.level_min} nextMin={me.next_level_min} />
              </div>
            </div>
            {me.goal ? (
              <p className="mt-4 rounded-[20px] bg-accent-soft px-5 py-4 text-[15px] text-ink">
                <span className="block text-[12px] text-ink-muted">Миний зорилго</span>
                {me.goal}
              </p>
            ) : null}
            <Link href="/me/profile" className={buttonClasses({ variant: "secondary", className: "mt-4 w-full" })}>
              Профайл засах
            </Link>
          </Card>
        ) : (
          <NotLinked />
        )}
        <p className="px-1 text-[13px] text-ink-muted">Нэвтэрсэн хаяг: {user.email}</p>
      </div>

      <div className="flex min-w-0 flex-col gap-4 lg:gap-6">
        <Menu title="Сургалт">
          <MenuRow href="/growth" icon={TrendingUp} label="Growth" hint="Сургалтын явц, үг, IELTS оноо" />
          <MenuRow href="/achievements" icon={Trophy} label="Амжилт ба тэмдэг" hint="XP, тэмдэг, ангийн жагсаалт" />
          <MenuRow href="/schedule" icon={CalendarDays} label="Хуваарь ба ирц" />
        </Menu>
        <Menu title="Сургалтын алба">
          <MenuRow href="/requests/new?kind=leave" icon={CalendarOff} label="Чөлөөний хүсэлт гаргах" />
          <MenuRow href="/requests/new" icon={FileText} label="Бусад хүсэлт" hint="Нөхөх хичээл, анги солих, тодорхойлолт" />
          <MenuRow href="/requests" icon={Inbox} label="Миний хүсэлтүүд" value={pending ? `${pending} хүлээгдэж буй` : undefined} />
        </Menu>
        <Menu title="Тохиргоо">
          <MenuRow
            href="/me/phone"
            icon={Phone}
            label="Утасны дугаар"
            hint="Сургалтын алба энэ дугаараар холбогдоно"
            value={me?.phone ? showPhone(me.phone) : undefined}
          />
          <MenuRow href="/me/app" icon={Download} label="Апп татах" hint="Android, iPhone-ийн нүүр дэлгэцэнд суулгах" />
          <MenuRow href="/me/profile" icon={UserRound} label="Профайл засах" hint="Дүр, хоч, зорилго, сонирхол" />
          <MenuRow
            href="/me/profile#privacy"
            icon={ShieldCheck}
            label="Нууцлал"
            hint="Ангийн XP жагсаалтад харагдах эсэх"
            value={me ? (me.leaderboard_opt_in ? "Харагдана" : "Нуусан") : undefined}
          />
        </Menu>
        <Card>
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-[18px] bg-accent-mid text-accent-ink">
              <LifeBuoy className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-semibold text-ink">Тусламж</p>
              <p className="mt-1 text-[14px] text-ink-muted">
                Асуудал гарвал анги хариуцсан багштайгаа холбогдоно уу. Сургалтын албанд хүсэлт хэсгээс бичээрэй.
              </p>
            </div>
          </div>
        </Card>
        <SignOutButton className="w-full sm:w-auto" />
      </div>
    </div>
  );
}

function Menu({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-[28px] bg-card p-3 pt-5">
      <h2 className="px-4 pb-2 text-[18px] font-semibold text-ink">{title}</h2>
      <ul>{children}</ul>
    </section>
  );
}

function MenuRow({ href, icon: Icon, label, hint, value }: { href: string; icon: LucideIcon; label: string; hint?: string; value?: string }) {
  return (
    <li>
      <Link href={href} className={cn("flex items-center gap-3 rounded-[22px] px-4 py-3 hover:bg-accent-soft", focusRingInset)}>
        <span className="grid size-12 shrink-0 place-items-center rounded-[18px] bg-accent-mid text-accent-ink">
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium text-ink">{label}</span>
          {hint ? <span className="block truncate text-[13px] text-ink-muted">{hint}</span> : null}
        </span>
        {value ? <span className="shrink-0 text-[13px] text-ink-muted">{value}</span> : null}
        <ChevronRight className="size-4 shrink-0 text-ink-faint" aria-hidden />
      </Link>
    </li>
  );
}
