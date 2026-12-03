import { formatTime, programLabels, ubParts } from "@eam/db";
import { cn } from "@eam/ui";
import Link from "next/link";
import type { DayRoom, DaySession } from "@/lib/data/dashboard";

const DAY_START = 8 * 60;
const DAY_END = 21 * 60 + 30;
const SPAN = DAY_END - DAY_START;
const HOURS = Array.from({ length: 14 }, (_, i) => 8 + i);

const pct = (minutes: number) => `${((Math.min(Math.max(minutes, DAY_START), DAY_END) - DAY_START) / SPAN) * 100}%`;
const minuteOfDay = (iso: string) => {
  const p = ubParts(iso);
  return p.hour * 60 + p.minute;
};

/**
 * Today at the academy: one row per room, lessons placed on a 08:00–21:30 axis and coloured by teacher,
 * with a line at the current time. Rooms with nothing on stay visible so free rooms are easy to spot.
 */
export function DayTimeline({ sessions, rooms, now, showAllRooms = true }: { sessions: DaySession[]; rooms: DayRoom[]; now: Date; showAllRooms?: boolean }) {
  const nowMinute = (() => {
    const p = ubParts(now);
    return p.hour * 60 + p.minute;
  })();
  const usedRoomIds = new Set(sessions.map((s) => s.room_id));
  const visibleRooms = (showAllRooms ? rooms : rooms.filter((r) => usedRoomIds.has(r.id))).toSorted(
    (a, b) => (a.branches?.name ?? "").localeCompare(b.branches?.name ?? "") || a.name.localeCompare(b.name),
  );
  const unassigned = sessions.filter((s) => !s.room_id);
  const rows = [
    ...visibleRooms.map((room) => ({ key: room.id, label: room.name, branch: room.branches?.name, items: sessions.filter((s) => s.room_id === room.id) })),
    ...(unassigned.length ? [{ key: "none", label: "Танхимгүй", branch: undefined, items: unassigned }] : []),
  ];
  const showNow = nowMinute >= DAY_START && nowMinute <= DAY_END;

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[760px]">
        <div className="grid grid-cols-[9rem_1fr] text-xs text-ink-muted">
          <div />
          <div className="relative h-6">
            {HOURS.map((h) => (
              <span key={h} className="tabular absolute -translate-x-1/2" style={{ left: pct(h * 60) }}>
                {String(h).padStart(2, "0")}:00
              </span>
            ))}
          </div>
        </div>
        <div className="relative">
          {rows.map((row, i) => {
            const previousBranch = i > 0 ? rows[i - 1].branch : undefined;
            return (
              <div key={row.key}>
                {row.branch && row.branch !== previousBranch ? (
                  <p className={cn("text-xs font-medium text-ink-muted", i > 0 ? "mt-3 mb-1" : "mb-1")}>{row.branch}</p>
                ) : null}
                <div className="grid grid-cols-[9rem_1fr] items-stretch">
                  <div className="flex items-center pr-3 text-[13px] text-ink">{row.label}</div>
                  <div className="relative h-14 border-t border-line">
                    {HOURS.map((h) => (
                      <span key={h} aria-hidden className="absolute inset-y-0 w-px bg-line/70" style={{ left: pct(h * 60) }} />
                    ))}
                    {stackLanes(row.items).map(({ session: s, lane, lanes, clash }) => {
                      const start = minuteOfDay(s.starts_at);
                      const end = minuteOfDay(s.ends_at);
                      const color = s.teachers?.color ?? "#8b94a6";
                      const live = s.status !== "cancelled" && nowMinute >= start && nowMinute < end;
                      const when = `${formatTime(s.starts_at)}–${formatTime(s.ends_at)}`;
                      const title = `${clash ? "Танхим давхардсан! " : ""}${s.groups?.code ?? ""}, ${when}, ${s.teachers?.full_name ?? ""}`;
                      return (
                        <Link
                          key={s.id}
                          href={`/sessions/${s.id}`}
                          className={cn(
                            "absolute overflow-hidden rounded-md border-l-[3px] px-2 text-left leading-tight",
                            lanes > 1 ? "py-0.5" : "py-1",
                            "transition-[filter] hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent",
                            s.status === "cancelled" && "line-through opacity-50",
                            clash && "ring-2 ring-negative",
                          )}
                          style={{
                            left: pct(start),
                            width: `calc(${pct(end)} - ${pct(start)} - 2px)`,
                            top: `calc(${(lane / lanes) * 100}% + 4px)`,
                            height: `calc(${100 / lanes}% - ${lanes > 1 ? 6 : 8}px)`,
                            borderLeftColor: color,
                            background: `color-mix(in oklab, ${color} ${live ? 22 : 12}%, white)`,
                          }}
                          title={title}
                        >
                          <span className="block truncate text-[12px] font-semibold text-ink">{s.groups?.code}</span>
                          <span className="block truncate text-[11px] text-ink-muted">
                            {formatTime(s.starts_at)}–{formatTime(s.ends_at)} {s.teachers?.full_name}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
          {showNow ? (
            <div aria-hidden className="pointer-events-none absolute inset-y-0 grid w-full grid-cols-[9rem_1fr]">
              <div />
              <div className="relative">
                <span className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-negative" style={{ left: pct(nowMinute) }} />
                <span className="absolute -top-1 size-2 -translate-x-1/2 rounded-full bg-negative" style={{ left: pct(nowMinute) }} />
              </div>
            </div>
          ) : null}
        </div>
        {!sessions.length ? <p className="py-4 text-center text-[13px] text-ink-muted">Өнөөдөр хичээл товлогдоогүй байна.</p> : null}
      </div>
    </div>
  );
}

/**
 * Splits a room's lessons into lanes so overlapping ones sit one above the other instead of on top of each other.
 * Overlap within a room is a double booking, so those lessons are flagged as clashes.
 */
function stackLanes(items: DaySession[]) {
  const sorted = items.toSorted((a, b) => a.starts_at.localeCompare(b.starts_at));
  const laneEnds: string[] = [];
  const placed = sorted.map((session) => {
    let lane = laneEnds.findIndex((end) => end <= session.starts_at);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = session.ends_at;
    return { session, lane };
  });
  const lanes = Math.max(1, laneEnds.length);
  const live = (s: DaySession) => s.status !== "cancelled";
  return placed.map((p) => ({
    ...p,
    lanes,
    clash:
      live(p.session) &&
      placed.some(
        (o) => o.session.id !== p.session.id && live(o.session) && o.session.starts_at < p.session.ends_at && p.session.starts_at < o.session.ends_at,
      ),
  }));
}

/** Small legend of the programmes on today's board. */
export function programSummary(sessions: DaySession[]) {
  const counts = new Map<string, number>();
  for (const s of sessions) {
    const program = s.groups?.courses?.program;
    if (program) counts.set(programLabels[program], (counts.get(programLabels[program]) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, n]) => `${label} ${n}`).join(", ");
}
