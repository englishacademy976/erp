import { formatNumber } from "@eam/db";
import { formatBytes } from "@/lib/system-labels";

type TableInfo = { table_name: string; estimated_rows: number; total_bytes: number };
type TableLink = { from_table: string; to_table: string };

/** The tables by what they are about, on the two sides of the map. One that is named nowhere here belongs to the system. */
const AREAS = [
  { label: "Сурагч", side: 1, tables: ["students", "enrollments", "student_profiles", "student_requests", "exam_results", "transfers"] },
  { label: "Анги", side: 1, tables: ["groups", "class_stages", "class_sessions", "attendance"] },
  { label: "Даалгавар", side: 1, tables: ["courses", "homework", "homework_submissions", "vocab_decks", "vocab_days", "vocab_words", "vocab_progress"] },
  { label: "Багш", side: -1, tables: ["teachers", "teacher_shifts", "teacher_work_logs"] },
  { label: "Санхүү", side: -1, tables: ["payments", "expenses", "leads"] },
  { label: "XP оноо", side: -1, tables: ["xp_events", "xp_levels", "xp_sources", "badges", "student_badges"] },
  { label: "Систем", side: -1, tables: [] as string[] },
];

const WIDTH = 1120;
const ROW = 28;
const GAP = 34;
const HUB = { x: 226, r: 44 };
const NODE_X = 352;

/**
 * The database as a constellation: the whole in the middle, what it is about on either side, and every table as a point as big as
 * what it holds. The faint lines are the references between tables. The table list under it says the same in words.
 */
export function DataMap({ tables, links, total }: { tables: TableInfo[]; links: TableLink[]; total: number }) {
  const named = new Set(AREAS.flatMap((a) => a.tables));
  const largest = Math.max(1, ...tables.map((t) => t.total_bytes));
  const areas = AREAS.map((area) => ({
    ...area,
    own: tables.filter((t) => (area.tables.length ? area.tables.includes(t.table_name) : !named.has(t.table_name))),
  })).filter((a) => a.own.length);
  const tall = (side: number) => {
    const here = areas.filter((a) => a.side === side);
    return here.reduce((sum, a) => sum + a.own.length * ROW, 0) + (here.length - 1) * GAP;
  };
  const height = Math.max(tall(1), tall(-1)) + 40;
  const centre = { x: WIDTH / 2, y: height / 2 };

  const placed = areas.map((area, i) => {
    const above = areas.slice(0, i).filter((a) => a.side === area.side);
    const top = (height - tall(area.side)) / 2 + above.reduce((sum, a) => sum + a.own.length * ROW + GAP, 0);
    return {
      ...area,
      hub: { x: centre.x + area.side * HUB.x, y: top + (area.own.length * ROW) / 2 },
      rows: area.own.reduce((sum, t) => sum + t.estimated_rows, 0),
      nodes: area.own.map((table, j) => ({
        table,
        x: centre.x + area.side * NODE_X,
        y: top + (j + 0.5) * ROW,
        r: 3.5 + 7 * Math.sqrt(table.total_bytes / largest),
      })),
    };
  });
  const where = new Map(placed.flatMap((a) => a.nodes.map((n) => [n.table.table_name, n] as const)));

  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        role="img"
        aria-label={`Өгөгдлийн сангийн ${tables.length} хүснэгтийн зураглал`}
        className="mx-auto w-full max-w-6xl min-w-[820px]"
      >
        <g fill="none" className="stroke-accent" strokeOpacity="0.13">
          {links.map((l) => {
            const [a, b] = [where.get(l.from_table), where.get(l.to_table)];
            if (!a || !b) return null;
            // Pulled towards the middle, so a reference within one side bows inwards instead of running down the labels.
            const pull = { x: centre.x, y: (a.y + b.y) / 2 };
            return <path key={`${l.from_table}-${l.to_table}`} d={`M${a.x} ${a.y}Q${pull.x} ${pull.y} ${b.x} ${b.y}`} />;
          })}
        </g>

        {placed.map((area) => (
          <g key={area.label}>
            <path
              d={`M${area.hub.x} ${area.hub.y}L${centre.x} ${centre.y}`}
              strokeDasharray="3 9"
              strokeWidth="1.5"
              strokeOpacity="0.7"
              className="animate-data-flow stroke-accent motion-reduce:animate-none"
            />
            {area.nodes.map((n) => (
              <g key={n.table.table_name}>
                <path d={`M${area.hub.x} ${area.hub.y}L${n.x} ${n.y}`} className="stroke-line-strong" />
                <circle cx={n.x} cy={n.y} r={n.r} className="fill-accent transition-[fill] hover:fill-accent-strong">
                  <title>{`${n.table.table_name}: ${formatNumber(n.table.estimated_rows)} мөр, ${formatBytes(n.table.total_bytes)}`}</title>
                </circle>
                <text x={n.x + area.side * 18} y={n.y + 4} textAnchor={area.side > 0 ? "start" : "end"} className="fill-ink-muted text-[12px]">
                  {n.table.table_name}
                </text>
              </g>
            ))}
            <circle cx={area.hub.x} cy={area.hub.y} r={HUB.r} className="fill-surface stroke-accent" strokeOpacity="0.8" />
            <text x={area.hub.x} y={area.hub.y - 3} textAnchor="middle" className="fill-ink text-[12px] font-bold">
              {area.label}
            </text>
            <text x={area.hub.x} y={area.hub.y + 15} textAnchor="middle" className="tabular fill-accent text-[13px]">
              {formatNumber(area.rows)}
            </text>
          </g>
        ))}

        <circle cx={centre.x} cy={centre.y} r="74" className="fill-accent-soft stroke-accent" strokeWidth="2" />
        <circle cx={centre.x} cy={centre.y} r="85" fill="none" className="stroke-accent" strokeOpacity="0.35" strokeDasharray="2 7" strokeWidth="6" />
        <text x={centre.x} y={centre.y + 3} textAnchor="middle" className="tabular fill-accent-strong text-[26px] font-bold">
          {formatBytes(total)}
        </text>
        <text x={centre.x} y={centre.y + 25} textAnchor="middle" className="fill-ink-muted text-[12px]">
          {tables.length} хүснэгт
        </text>
      </svg>
    </div>
  );
}
