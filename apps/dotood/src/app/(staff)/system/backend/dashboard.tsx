import { formatDate, formatDayMonth, formatNumber } from "@eam/db";
import { getServerMetrics } from "@eam/server/metrics";
import { cn, focusRing } from "@eam/ui";
import { DataMap } from "@/components/data-map";
import { Gauge, HudPanel, Lamp, TrendLine } from "@/components/hud";
import { requireRole, withRole } from "@/lib/auth";
import { getDataMap, getUsage } from "@/lib/data/system";
import { PLANS, planVerdict, type Limit } from "@/lib/supabase-plan";
import { formatBytes } from "@/lib/system-labels";

const ENGINEER = ["engineer"] as const;

const amount = (value: number, unit: Limit["unit"]) => (unit === "bytes" ? formatBytes(value) : formatNumber(value));
const ring = (share: number) => (share >= 0.9 ? "stroke-negative" : share >= 0.7 ? "stroke-warning" : "stroke-accent");
const projectPage = `https://supabase.com/dashboard/project/${new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://x.supabase.co").host.split(".")[0]}`;

/** The answer to "do we have to pay for more yet?", worked out afresh on every visit, with the figures it rests on. */
export async function PlanVerdict() {
  const [, { usage, history }] = await withRole(ENGINEER, getUsage());
  const verdict = planVerdict(usage, history);
  const lit = { safe: "text-positive", soon: "text-warning", now: "text-negative" }[verdict.level];
  return (
    <HudPanel title="Supabase багц">
      <div className="grid items-center gap-8 xl:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <p className={cn("flex items-center gap-3 text-[24px] leading-tight font-bold sm:text-[28px]", lit)}>
            <Lamp tone={verdict.level === "safe" ? "good" : verdict.level === "soon" ? "warn" : "bad"} />
            {verdict.title}
          </p>
          <ul className="mt-3 flex max-w-[72ch] flex-col gap-1 text-[14px] text-ink">
            {verdict.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] text-ink-muted">
            Одоо {verdict.plan.name} багц, сард ${verdict.plan.price}.
            {verdict.plan === PLANS.free ? ` Pro багц сард $${PLANS.pro.price}: 8 GB, өдөр бүрийн нөөц, зогсолтгүй.` : null}{" "}
            <a href={`${projectPage}/settings/billing`} target="_blank" rel="noopener noreferrer" className={cn("text-accent hover:underline", focusRing)}>
              Supabase дээр нээх
            </a>
          </p>
        </div>
        <div className="grid grid-cols-3 gap-6">
          {verdict.limits.map((l) => (
            <Gauge
              key={l.label}
              label={l.label}
              detail={`${amount(l.used, l.unit)} / ${amount(l.limit, l.unit)}`}
              share={l.used / l.limit}
              className={ring(l.used / l.limit)}
            />
          ))}
        </div>
      </div>
    </HudPanel>
  );
}

/** Every table on one picture. */
export async function Constellation() {
  const [, [{ tables, links }, { usage }]] = await withRole(ENGINEER, Promise.all([getDataMap(), getUsage()]));
  return (
    <HudPanel title="Өгөгдлийн зураглал">
      <DataMap tables={tables} links={links} total={Number(usage.database_bytes)} />
    </HudPanel>
  );
}

/** How many of each thing the academy keeps. */
export async function Contents() {
  const [, { usage: u }] = await withRole(ENGINEER, getUsage());
  const rows = [
    { label: "Сурагч", value: u.students },
    { label: "Багш", value: u.teachers },
    { label: "Анги", value: u.classes },
    { label: "Хичээл", value: u.lessons },
    { label: "Ирцийн тэмдэглэгээ", value: u.attendance },
    { label: "Гэрийн даалгавар", value: u.homework },
    { label: "Төлбөр", value: u.payments },
    { label: "Англи үг", value: u.words },
  ];
  const most = Math.max(1, ...rows.map((r) => r.value));
  return (
    <HudPanel title="Юу хадгалж байна" className="h-full">
      <dl className="flex flex-col gap-3.5">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-[13px] text-ink-muted">{r.label}</dt>
              <dd className="tabular text-[16px] font-bold text-ink">{formatNumber(r.value)}</dd>
            </div>
            <div aria-hidden className="mt-1 h-[3px] bg-line">
              <div className="h-full bg-accent" style={{ width: `${Math.sqrt(r.value / most) * 100}%` }} />
            </div>
          </div>
        ))}
      </dl>
    </HudPanel>
  );
}

/** The server itself: memory, processor, disk and connections. */
export async function Server() {
  await requireRole(ENGINEER); // the metrics take the secret key
  const [metrics, { usage }] = await Promise.all([getServerMetrics(), getUsage()]);
  const days = metrics ? Math.floor((new Date().getTime() - metrics.startedAt) / 86_400_000) : 0;
  return (
    <HudPanel title="Сервер" className="h-full">
      {metrics ? (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-4 xl:grid-cols-2">
            <Gauge label="Ачаалал" detail="сүүлийн 5 минут" share={metrics.load} className={ring(metrics.load)} />
            <Gauge
              label="Санах ой"
              detail={`${formatBytes(metrics.memory.used)} / ${formatBytes(metrics.memory.total)}`}
              share={metrics.memory.used / metrics.memory.total}
              className={ring(metrics.memory.used / metrics.memory.total)}
            />
            <Gauge
              label="Диск"
              detail={`${formatBytes(metrics.disk.used)} / ${formatBytes(metrics.disk.total)}`}
              share={metrics.disk.used / metrics.disk.total}
              className={ring(metrics.disk.used / metrics.disk.total)}
            />
            <Gauge
              label="Холболт"
              detail={`${usage.connections} / ${usage.max_connections}`}
              share={usage.connections / usage.max_connections}
              className={ring(usage.connections / usage.max_connections)}
            />
          </div>
          <p className="mt-5 border-t border-line pt-3 text-[12px] text-ink-muted">
            {days ? `${days} хоног тасралтгүй ажиллаж байна.` : "Өнөөдөр дахин ассан."}
          </p>
        </>
      ) : (
        <p className="text-[13px] text-ink-muted">Supabase серверийн үзүүлэлтийг одоо өгсөнгүй. Хуудсаа дахин ачаална уу.</p>
      )}
    </HudPanel>
  );
}

/** The size of the database and the number of students, a reading a day. */
export async function Growth() {
  const [, { history }] = await withRole(ENGINEER, getUsage());
  const first = history[0];
  return (
    <HudPanel title="Өсөлт" className="h-full">
      <TrendLine
        label="Өгөгдлийн сан"
        value={formatBytes(Number(history.at(-1)?.database_bytes ?? 0))}
        points={history.map((h) => ({ value: Number(h.database_bytes), text: `${formatDayMonth(h.day)}: ${formatBytes(Number(h.database_bytes))}` }))}
      />
      <div className="mt-6 border-t border-line pt-5">
        <TrendLine
          label="Сурагч"
          value={formatNumber(history.at(-1)?.students ?? 0)}
          points={history.map((h) => ({ value: h.students, text: `${formatDayMonth(h.day)}: ${h.students} сурагч` }))}
        />
      </div>
      <p className="mt-5 border-t border-line pt-3 text-[12px] text-ink-muted">
        {history.length < 2 ? "Өдөр бүр нэг цэг нэмэгдэж, график маргаашаас зурагдана." : `${formatDate(first.day)}-өөс хойш, өдөр бүр автоматаар.`}
      </p>
    </HudPanel>
  );
}
