import { formatDayMonth, formatNumber, formatTime, roleLabels, ubDate, ubToday } from "@eam/db";
import { cn, focusRing } from "@eam/ui";
import Link from "next/link";
import { DayBars, Gauge, HudPanel, Lamp, Reading } from "@/components/hud";
import { HudCore, type Briefing } from "@/components/hud-core";
import { withRole } from "@/lib/auth";
import { getAccounts, getAuditTrail, getErrorGroups, getErrorTimeline, getSystemOverview, getUsage } from "@/lib/data/system";
import { planVerdict } from "@/lib/supabase-plan";
import { auditActionLabels, auditEventLabels, auditTableLabels, formatBytes } from "@/lib/system-labels";

const ENGINEER = ["engineer"] as const;
/** The first day errors were recorded: earlier days have no value, which is not the same as no errors. */
const FIRST_DAY = "2026-12-03";
const DAYS = 30;

type Accounts = Awaited<ReturnType<typeof getAccounts>>;
type Overview = Awaited<ReturnType<typeof getSystemOverview>>;

const isOpen = (a: Accounts["accounts"][number]) => a.is_active && !a.banned;

/** The teachers who can sign in, and those still waiting for access. */
function teacherAccess({ accounts, teachers }: Accounts) {
  const open = new Set(accounts.filter(isOpen).map((a) => a.id));
  return { signsIn: teachers.filter((t) => t.profile_id && open.has(t.profile_id)).length, waiting: teachers.filter((t) => !t.profile_id) };
}

/** What the system guards against, and whether each holds. */
function defences(o: Overview) {
  return [
    { ok: o.tables_without_rls === 0, label: o.tables_without_rls ? `${o.tables_without_rls} хүснэгт хамгаалалтгүй` : "Хүснэгтүүд хамгаалалттай" },
    { ok: o.demo_logins_active === 0, label: o.demo_logins_active ? `${o.demo_logins_active} demo данс нээлттэй` : "Demo данс хаалттай" },
    { ok: o.csp_reports_24h === 0, label: o.csp_reports_24h ? "Гадны код ажиллах гэж оролдсон" : "Гадны код ажиллаагүй" },
  ];
}

/** The centre of the screen: the state of everything in one light, read out when pressed, and three gauges under it. */
export async function Core() {
  const [, [o, people, use]] = await withRole(ENGINEER, Promise.all([getSystemOverview(), getAccounts(), getUsage()]));
  const { signsIn, waiting } = teacherAccess(people);
  const guards = defences(o);
  const held = guards.filter((g) => g.ok).length;
  const plan = planVerdict(use.usage, use.history);
  const full = plan.level === "now"; // anything less is advice, not an alarm
  const well = o.errors_24h === 0 && held === guards.length && !full;

  const briefing: Briefing = [
    { mn: "Сайн байна уу. Системийн тайлан.", en: "Good day. Here is your system report." },
    o.errors_24h
      ? { mn: `Сүүлийн 24 цагт ${o.errors_24h} алдаа гарсан.`, en: `${o.errors_24h} errors in the last 24 hours.` }
      : { mn: "Сүүлийн 24 цагт алдаа гараагүй.", en: "No errors in the last 24 hours." },
    {
      mn: `${o.accounts_active} данс идэвхтэй, өнөөдөр ${o.signins_24h} хүн нэвтэрсэн.`,
      en: `${o.accounts_active} accounts are active. ${o.signins_24h} people signed in today.`,
    },
    waiting.length
      ? { mn: `${waiting.length} багш нэвтрэх эрх хүлээж байна.`, en: `${waiting.length} teachers are waiting for access.` }
      : { mn: "Бүх багш нэвтрэх эрхтэй.", en: "Every teacher has access." },
    held === guards.length
      ? { mn: "Аюулгүй байдал хэвийн.", en: "All defences are holding." }
      : { mn: `Аюулгүй байдлын ${guards.length - held} зүйлийг анхаарна уу.`, en: "Your attention is needed on security." },
    plan.level === "safe"
      ? { mn: "Supabase багц хангалттай.", en: "The Supabase plan is sufficient." }
      : { mn: "Supabase багцаа ахиулах цаг болж байна.", en: "It is time to consider upgrading the Supabase plan." },
  ];
  const teachers = signsIn + waiting.length;

  return (
    <div className="flex flex-col items-center gap-8">
      <HudCore
        status={
          well
            ? "Бүх систем хэвийн"
            : o.errors_24h
              ? `${o.errors_24h} алдаа анхаарах`
              : held < guards.length
                ? "Хамгаалалт анхаарах"
                : "Supabase багц дүүрч байна"
        }
        alert={!well}
        briefing={briefing}
      />
      <div className="grid w-full max-w-md grid-cols-3 gap-4">
        <Gauge
          label="Хамгаалалт"
          detail={`${held}/${guards.length}`}
          share={held / guards.length}
          className={held === guards.length ? "stroke-positive" : "stroke-warning"}
        />
        <Gauge label="Багшийн эрх" detail={`${signsIn}/${teachers}`} share={teachers ? signsIn / teachers : 0} className="stroke-accent" />
        <Gauge
          label="Идэвхтэй данс"
          detail={`${o.accounts_active}/${o.accounts_total}`}
          share={o.accounts_total ? o.accounts_active / o.accounts_total : 0}
          className="stroke-violet"
        />
      </div>
    </div>
  );
}

/** The defences, the size of the database, and everyone with an account: who is in and who has not come yet. */
export async function Vitals() {
  const [, [o, { accounts }, use]] = await withRole(ENGINEER, Promise.all([getSystemOverview(), getAccounts(), getUsage()]));
  const today = ubToday();
  const guards = defences(o);
  const held = guards.filter((g) => g.ok).length;
  const plan = planVerdict(use.usage, use.history);
  const people = accounts.filter((a) => a.role !== "student").toSorted((a, b) => (b.last_sign_in_at ?? "").localeCompare(a.last_sign_in_at ?? ""));
  return (
    <HudPanel title="Системийн төлөв" href="/system/users">
      <Reading label="Хамгаалалт" className="-mt-2.5" value={`${held}/${guards.length}`} share={held / guards.length} good={held === guards.length} />
      <Reading label="Өнөөдөр нэвтэрсэн" value={formatNumber(o.signins_24h)} share={o.accounts_active ? o.signins_24h / o.accounts_active : 0} good />
      <div className="flex items-center justify-between gap-3 border-b border-line py-2.5">
        <span className="text-[12px] text-ink-muted">Өгөгдлийн сан</span>
        <span className="tabular text-[17px] font-bold text-ink">{formatBytes(Number(use.usage.database_bytes))}</span>
      </div>
      <Link
        href="/system/backend"
        className={cn("flex items-center justify-between gap-3 border-b border-line py-2.5 text-[12px] text-ink-muted hover:text-ink", focusRing)}
      >
        Supabase багц
        <span className={cn("font-bold", plan.level === "safe" ? "text-positive" : plan.level === "soon" ? "text-warning" : "text-negative")}>
          {plan.level === "safe" ? "хангалттай" : "ахиулах"}
        </span>
      </Link>
      <ul className="mt-3 flex flex-col gap-2">
        {people.slice(0, 7).map((a) => (
          <li key={a.id} className="flex items-center gap-2.5 text-[13px]">
            <Lamp tone={!isOpen(a) ? "bad" : a.last_sign_in_at ? "good" : "off"} />
            <span className="min-w-0 flex-1 truncate text-ink">{a.full_name || a.email}</span>
            <span className="tabular shrink-0 text-[11px] text-ink-muted" title={roleLabels[a.role]}>
              {!isOpen(a)
                ? "хаалттай"
                : !a.last_sign_in_at
                  ? "ороогүй"
                  : ubDate(a.last_sign_in_at) === today
                    ? formatTime(a.last_sign_in_at)
                    : formatDayMonth(a.last_sign_in_at)}
            </span>
          </li>
        ))}
      </ul>
      <ul className="mt-4 flex flex-col gap-1.5 border-t border-line pt-3">
        {guards.map((g) => (
          <li key={g.label} className={cn("flex items-center gap-2.5 text-[12px]", g.ok ? "text-ink-muted" : "font-bold text-warning")}>
            <Lamp tone={g.ok ? "good" : "warn"} />
            {g.label}
          </li>
        ))}
      </ul>
    </HudPanel>
  );
}

/** What happened, newest first: the time, what it was, and who did it. */
export async function Log() {
  const [, rows] = await withRole(ENGINEER, getAuditTrail({}));
  const today = ubToday();
  return (
    <HudPanel title="Үйлдлийн бүртгэл" href="/system/audit">
      {rows.length ? (
        <ol className="flex flex-col gap-2.5">
          {rows.slice(0, 9).map((r) => (
            <li key={r.id} className="grid grid-cols-[52px_minmax(0,1fr)] gap-3 text-[13px] leading-tight">
              <span className="tabular text-[12px] text-accent">{ubDate(r.at) === today ? formatTime(r.at) : ubDate(r.at).slice(5).replace("-", ".")}</span>
              <span className="min-w-0">
                <span className="block truncate text-ink">
                  {r.event
                    ? (auditEventLabels[r.event] ?? r.event)
                    : `${auditTableLabels[r.table_name] ?? r.table_name} ${auditActionLabels[r.action]?.toLowerCase()}`}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-ink-muted">{r.actor_name ?? "Систем"}</span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-[13px] text-ink-muted">Өөрчлөлт бүртгэгдээгүй байна.</p>
      )}
    </HudPanel>
  );
}

/** Errors: this week's count, thirty days of them, and the ones that keep coming. */
export async function Errors() {
  const [, [o, days, groups]] = await withRole(ENGINEER, Promise.all([getSystemOverview(), getErrorTimeline(DAYS), getErrorGroups({ days: 7, limit: 3 })]));
  return (
    <HudPanel title="Алдаа" href="/system/errors">
      <p className="text-[12px] text-ink-muted">Сүүлийн 7 хоног</p>
      <p className="tabular mt-1 text-[40px] leading-none font-bold text-accent-strong">{formatNumber(o.errors_7d)}</p>
      <p className={cn("mt-2 text-[12px]", o.errors_24h ? "text-negative" : "text-positive")}>
        {o.errors_24h ? `▲ ${o.errors_24h} нь сүүлийн 24 цагт, ${o.affected_users_24h} хэрэглэгч` : "▼ сүүлийн 24 цагт алдаагүй"}
      </p>
      <div className="mt-4">
        <DayBars
          days={days.map((d) => {
            const value = d.day < FIRST_DAY ? null : d.errors;
            return { day: d.day, value, text: `${formatDayMonth(d.day)}: ${value === null ? "бүртгэл эхлээгүй" : value ? `${value} алдаа` : "алдаагүй"}` };
          })}
        />
        <p className="mt-2 text-[11px] text-ink-muted">Сүүлийн {DAYS} хоног</p>
      </div>
      {groups.length ? (
        <ul className="mt-4 flex flex-col gap-2 border-t border-line pt-3">
          {groups.map((g) => (
            <li key={g.fingerprint}>
              <Link href={`/system/errors/${g.fingerprint}`} className={cn("flex items-baseline gap-3 text-[12px] text-ink-muted hover:text-ink", focusRing)}>
                <span className="min-w-0 flex-1 truncate">{g.message}</span>
                <span className="tabular shrink-0 font-bold text-ink">{g.occurrences}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </HudPanel>
  );
}

/** The teachers still waiting for access, each one press away from it. */
export async function TeacherAccess() {
  const [, people] = await withRole(ENGINEER, getAccounts());
  const { signsIn, waiting } = teacherAccess(people);
  return (
    <HudPanel title="Багшийн эрх" href="/system/users">
      <div className="grid grid-cols-2 divide-x divide-line">
        <p>
          <span className="block text-[12px] text-ink-muted">Нэвтэрч чадна</span>
          <span className="tabular mt-1 block text-[30px] leading-none font-bold text-positive">{signsIn}</span>
        </p>
        <p className="pl-4">
          <span className="block text-[12px] text-ink-muted">Эрх хүлээж буй</span>
          <span className={cn("tabular mt-1 block text-[30px] leading-none font-bold", waiting.length ? "text-warning" : "text-ink")}>{waiting.length}</span>
        </p>
      </div>
      {waiting.length ? (
        <ul className="mt-4 flex flex-col border-t border-line">
          {waiting.slice(0, 6).map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 border-b border-line py-2 last:border-0">
              <span className="min-w-0 truncate text-[13px] text-ink">{t.full_name}</span>
              <Link
                href={`/system/users/new?teacher=${t.id}`}
                className={cn(
                  "shrink-0 border border-line-strong px-2.5 py-1 text-[11px] text-accent transition-colors hover:border-accent hover:bg-accent-soft",
                  focusRing,
                )}
              >
                Эрх олгох
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </HudPanel>
  );
}
