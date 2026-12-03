import { formatDateTime, roleLabels } from "@eam/db";
import { Badge, Table, TBody, TD, TH, THead, TR } from "@eam/ui";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getErrorDetail } from "@/lib/data/system";
import { appLabels, errorKindLabels, errorKindTones } from "@/lib/system-labels";

const isFingerprint = (value: string) => /^[0-9a-f]{32}$/.test(value);

/** One error group: what it says, where it happened, the latest stack and every affected person. */
export async function SystemErrorView({ fingerprint }: { fingerprint: string }) {
  if (!isFingerprint(fingerprint)) notFound();
  const [, { events, people }] = await Promise.all([requireRole(["engineer"]), getErrorDetail(fingerprint)]);
  const latest = events[0];
  if (!latest) notFound();
  const affected = [...people.values()];

  return (
    <div className="flex flex-col gap-6">
      <section>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={errorKindTones[latest.kind] ?? "neutral"}>{errorKindLabels[latest.kind] ?? latest.kind}</Badge>
          <span className="text-[13px] text-ink-muted">
            {appLabels[latest.app]} {latest.route ?? latest.path ?? ""} · {events.length} удаа (сүүлийн 50-аас) · хувилбар {latest.release ?? "—"}
          </span>
        </div>
        <p className="mt-3 text-[15px] font-medium break-words text-ink">{latest.message}</p>
        {latest.digest ? <p className="tabular mt-1 text-xs text-ink-muted">digest {latest.digest}</p> : null}
      </section>

      <section>
        <h3 className="mb-2 text-[15px] font-semibold">Нөлөөлсөн хэрэглэгчид ({affected.length})</h3>
        {affected.length ? (
          <ul className="flex flex-wrap gap-2">
            {affected.map((p) => (
              <li key={p.id} className="rounded-full border border-line px-3 py-1 text-[13px]">
                {p.full_name || p.email} <span className="text-ink-muted">· {roleLabels[p.role]}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[13px] text-ink-muted">Нэвтрээгүй хэрэглэгч эсвэл системийн алдаа.</p>
        )}
      </section>

      {latest.stack ? (
        <section>
          <h3 className="mb-2 text-[15px] font-semibold">Stack (сүүлийнх)</h3>
          <pre className="max-h-72 overflow-auto rounded-xl bg-sunken p-4 text-xs leading-relaxed whitespace-pre-wrap text-ink">{latest.stack}</pre>
        </section>
      ) : null}

      <section>
        <h3 className="mb-2 text-[15px] font-semibold">Гарсан удаа</h3>
        <div className="overflow-x-auto rounded-xl border border-line">
          <Table>
            <THead>
              <TR>
                <TH>Хэзээ</TH>
                <TH>Хэн</TH>
                <TH>Зам</TH>
                <TH>Хөтөч</TH>
              </TR>
            </THead>
            <TBody>
              {events.map((e) => {
                const who = e.user_id ? people.get(e.user_id) : undefined;
                return (
                  <TR key={e.id}>
                    <TD className="tabular text-[13px]">{formatDateTime(e.occurred_at)}</TD>
                    <TD className="text-[13px]">
                      {who ? `${who.full_name || who.email} (${roleLabels[who.role]})` : e.user_role ? roleLabels[e.user_role] : "—"}
                    </TD>
                    <TD className="max-w-48 truncate text-[13px] text-ink-muted">{e.path ?? "—"}</TD>
                    <TD className="max-w-64 truncate text-xs text-ink-muted">{e.user_agent ?? "—"}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        </div>
      </section>
    </div>
  );
}
