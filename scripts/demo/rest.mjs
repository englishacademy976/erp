// A small stand-in for Supabase's Data API (PostgREST) over PGlite: as much of it as the two apps use. Every request runs as the
// person who makes it, so the real row policies, triggers and functions decide what they get.

const id = (name) => `"${String(name).replaceAll('"', '""')}"`;
const literal = (value) => (value === null || value === undefined ? "null" : `'${String(value).replaceAll("'", "''")}'`);
/** Supabase's own limit on rows per request. */
const MAX_ROWS = 1000;

class ApiError extends Error {
  constructor(status, code, message, details = null, hint = null) {
    super(message);
    Object.assign(this, { status, code, details, hint });
  }
}

/** Splits on commas outside brackets and quotes. */
function split(text) {
  const parts = [];
  let depth = 0;
  let quoted = false;
  let part = "";
  for (const c of text) {
    if (c === '"') quoted = !quoted;
    if (!quoted && c === "(") depth++;
    if (!quoted && c === ")") depth--;
    if (c === "," && depth === 0 && !quoted) {
      parts.push(part);
      part = "";
    } else part += c;
  }
  if (part) parts.push(part);
  return parts;
}

/** "id,owner:profiles!fk!inner(full_name)" as a tree. */
const parseSelect = (text) =>
  split(text.replace(/\s+/g, "")).map((part) => {
    const open = part.indexOf("(");
    const children = open < 0 ? null : parseSelect(part.slice(open + 1, part.lastIndexOf(")")));
    const [first, ...hints] = (open < 0 ? part : part.slice(0, open)).split("!");
    const colon = first.indexOf(":");
    const name = colon < 0 ? first : first.slice(colon + 1);
    return {
      name,
      as: colon < 0 ? name : first.slice(0, colon),
      children,
      inner: hints.includes("inner"),
      fk: hints.find((h) => h !== "inner" && h !== "left"),
    };
  });

const OPERATORS = { eq: "=", neq: "<>", gt: ">", gte: ">=", lt: "<", lte: "<=", like: "like", ilike: "ilike", cs: "@>", cd: "<@", ov: "&&" };

/** "gte.2026-01-01", "not.in.(a,b)", "is.null" on one column. */
function condition(column, test) {
  const dot = test.indexOf(".");
  const operator = test.slice(0, dot);
  const value = test.slice(dot + 1);
  if (operator === "not") return `not (${condition(column, value)})`;
  if (operator === "is") return `${column} is ${["null", "true", "false"].includes(value) ? value : "unknown"}`;
  if (operator === "in") {
    const values = split(value.slice(1, -1)).map((v) => literal(v.replace(/^"(.*)"$/, "$1")));
    return values.length ? `${column} in (${values})` : "false";
  }
  if (!OPERATORS[operator]) throw new ApiError(400, "PGRST100", `Unknown operator ${operator}`);
  return `${column} ${OPERATORS[operator]} ${literal(operator.endsWith("like") ? value.replaceAll("*", "%") : value)}`;
}

/** The inside of or=(...) or and=(...). */
const logic = (alias, joiner, text) =>
  `(${split(text.slice(1, -1))
    .map((part) => {
      const group = part.match(/^(not\.)?(and|or)(\(.*\))$/);
      if (group) return `${group[1] ? "not " : ""}${logic(alias, group[2], group[3])}`;
      const dot = part.indexOf(".");
      return condition(`${alias}.${id(part.slice(0, dot))}`, part.slice(dot + 1));
    })
    .join(` ${joiner} `)})`;

const order = (alias, text) =>
  split(text)
    .map((part) => {
      const [column, ...rest] = part.split(".");
      const nulls = rest.includes("nullsfirst") ? " nulls first" : rest.includes("nullslast") ? " nulls last" : "";
      return `${alias}.${id(column)}${rest.includes("desc") ? " desc" : ""}${nulls}`;
    })
    .join(", ");

/** Query parameters as a tree: "enrollments.status=eq.active" belongs to the embedded enrollments. */
function parseFilters(params) {
  const root = { filters: [], embedded: {} };
  for (const [key, value] of params) {
    if (["select", "columns", "on_conflict"].includes(key)) continue;
    const path = key.split(".");
    let name = path.pop();
    if (path.at(-1) === "not") name = `${path.pop()}.${name}`;
    let node = root;
    for (const step of path) node = node.embedded[step] ??= { filters: [], embedded: {} };
    if (name === "order" || name === "limit" || name === "offset") node[name] = value;
    else node.filters.push([name, value]);
  }
  return root;
}

const where = (alias, filters) =>
  filters.map(([name, value]) =>
    name === "or" || name === "and"
      ? logic(alias, name, value)
      : name.startsWith("not.")
        ? `not ${logic(alias, name.slice(4), value)}`
        : condition(`${alias}.${id(name)}`, value),
  );

export async function createRest(db) {
  const query = async (sql) => (await db.query(sql)).rows;
  const [columns, keys, links, functions] = [
    await query(`
      select c.relname as relation, a.attname as name
      from pg_attribute a join pg_class c on c.oid = a.attrelid
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v') and a.attnum > 0 and not a.attisdropped`),
    await query(`
      select conrelid::regclass::text as relation, contype = 'p' as is_primary,
             (select json_agg(a.attname) from pg_attribute a where a.attrelid = conrelid and a.attnum = any (conkey)) as columns
      from pg_constraint where contype in ('p', 'u') and connamespace = 'public'::regnamespace`),
    await query(`
      select c.conname as name, f.relname as from_table, t.relname as to_table, fa.attname as from_column, ta.attname as to_column
      from pg_constraint c
      join pg_class f on f.oid = c.conrelid join pg_class t on t.oid = c.confrelid
      join pg_attribute fa on fa.attrelid = c.conrelid and fa.attnum = c.conkey[1]
      join pg_attribute ta on ta.attrelid = c.confrelid and ta.attnum = c.confkey[1]
      where c.contype = 'f' and c.connamespace = 'public'::regnamespace and t.relnamespace = 'public'::regnamespace and cardinality(c.conkey) = 1`),
    await query(`
      select p.proname as name, p.proretset as is_set, t.typname as result, t.typtype as kind, p.proargnames as names, p.proargmodes::text[] as modes,
             (select json_agg(format_type(x.t, null) order by x.n) from unnest(p.proargtypes) with ordinality x (t, n)) as types
      from pg_proc p join pg_type t on t.oid = p.prorettype
      where p.pronamespace = 'public'::regnamespace and p.prokind = 'f'`),
  ];
  const hasColumn = new Set(columns.map((c) => `${c.relation}.${c.name}`));
  const relations = new Set(columns.map((c) => c.relation));
  const unique = new Set(keys.filter((k) => k.columns.length === 1).map((k) => `${k.relation}.${k.columns[0]}`));
  const primaryKey = new Map(keys.filter((k) => k.is_primary).map((k) => [k.relation, k.columns]));

  /** How an embedded table hangs on its parent: through the parent's own foreign key (one row) or through the child's (many). */
  function relationship(parent, item) {
    const up = links.find((l) => l.from_table === parent && l.to_table === item.name && (!item.fk || l.name === item.fk || l.from_column === item.fk));
    if (up) return { one: true, on: (p, c) => `${c}.${id(up.to_column)} = ${p}.${id(up.from_column)}` };
    const down = links.find((l) => l.from_table === item.name && l.to_table === parent && (!item.fk || l.name === item.fk || l.from_column === item.fk));
    if (down) return { one: unique.has(`${item.name}.${down.from_column}`), on: (p, c) => `${c}.${id(down.from_column)} = ${p}.${id(down.to_column)}` };
    throw new ApiError(400, "PGRST200", `Could not find a relationship between '${parent}' and '${item.name}' in the schema cache`);
  }

  let aliases = 0;
  function select(relation, source, items, node, joined) {
    const alias = `t${aliases++}`;
    const conditions = [...(joined ? [joined(alias)] : []), ...where(alias, node.filters)];
    const fields = items.map((item) => {
      if (item.children) {
        const { one, on } = relationship(relation, item);
        const child = node.embedded[item.as] ?? node.embedded[item.name] ?? { filters: [], embedded: {} };
        const inside = select(item.name, `public.${id(item.name)}`, item.children, child, (c) => on(alias, c));
        if (item.inner) conditions.push(`exists (${inside})`);
        const row = `t${aliases++}`;
        return one
          ? `(select row_to_json(${row}) from (${inside} limit 1) ${row}) as ${id(item.as)}`
          : `(select coalesce(json_agg(${row}), '[]'::json) from (${inside}) ${row}) as ${id(item.as)}`;
      }
      if (item.name === "*") return `${alias}.*`;
      if (item.name === "count" && relation && !hasColumn.has(`${relation}.count`)) return "count(*) as count";
      const [name, cast] = item.name.split("::");
      return `${alias}.${id(name)}${cast ? `::${cast}` : ""} as ${id(item.as.split("::")[0])}`;
    });
    return [
      `select ${fields} from ${source} ${alias}`,
      conditions.length ? `where ${conditions.join(" and ")}` : "",
      node.order ? `order by ${order(alias, node.order)}` : "",
      joined && !node.limit ? "" : `limit ${Math.min(Number(node.limit ?? MAX_ROWS), joined ? Infinity : MAX_ROWS)}`,
      node.offset ? `offset ${Number(node.offset)}` : "",
    ].join(" ");
  }

  const rows = (inner) => `select coalesce(json_agg(r), '[]'::json)::text as body, count(*)::integer as n from (${inner}) r`;

  /** The answer to a request that gives rows: a list, or one object when the caller asked for exactly one. */
  function answer(request, { body, n }, status = 200) {
    if (!(request.headers.accept ?? "").includes("vnd.pgrst.object")) return { status, body };
    if (n !== 1) {
      throw new ApiError(406, "PGRST116", "Cannot coerce the result to a single JSON object", `The result contains ${n} rows`);
    }
    return { status, body: JSON.stringify(JSON.parse(body)[0]) };
  }

  async function rpc(run, name, request, params, body) {
    const fn = functions.find((f) => f.name === name);
    if (!fn) throw new ApiError(404, "PGRST202", `Could not find the function public.${name} in the schema cache`);
    const given = Object.keys(body);
    const inputs = (fn.names ?? []).filter((_, i) => !fn.modes || fn.modes[i] === "i" || fn.modes[i] === "b");
    const unknown = given.find((g) => !inputs.includes(g));
    if (unknown) throw new ApiError(404, "PGRST202", `Could not find the function public.${name}(${given}) in the schema cache`);
    const args = given.length
      ? `json_to_record(${literal(JSON.stringify(body))}::json) as a (${given.map((g) => `${id(g)} ${fn.types[inputs.indexOf(g)]}`)})`
      : "(select 1) a";
    const call = `public.${id(name)}(${given.map((g) => `${id(g)} => a.${id(g)}`)})`;

    if (fn.is_set) {
      const scalar = fn.kind !== "c" && fn.result !== "record";
      if (scalar)
        return answer(
          request,
          (await run(`select coalesce(json_agg(v), '[]'::json)::text as body, count(*)::integer as n from ${args}, lateral ${call} v`))[0],
        );
      const source = `(select f.* from ${args}, lateral ${call} f)`;
      return answer(request, (await run(rows(select(null, source, parseSelect(params.get("select") ?? "*"), parseFilters(params)))))[0]);
    }
    if (fn.result === "void") {
      await run(`select ${call} from ${args}`);
      return { status: 204 };
    }
    return { status: 200, body: (await run(`select to_json(${call})::text as body from ${args}`))[0].body ?? "null" };
  }

  async function table(run, name, request, params, body) {
    if (!relations.has(name)) throw new ApiError(404, "PGRST205", `Could not find the table 'public.${name}' in the schema cache`);
    const prefer = String(request.headers.prefer ?? "");
    const items = parseSelect(params.get("select") ?? "*");
    const source = `public.${id(name)}`;
    const node = parseFilters(params);

    if (request.method === "GET" || request.method === "HEAD") {
      const result = request.method === "GET" ? (await run(rows(select(name, source, items, node))))[0] : { body: undefined, n: 0 };
      const response = request.method === "GET" ? answer(request, result) : { status: 200 };
      if (prefer.includes("count=exact")) {
        const conditions = where("t", node.filters);
        const [{ total }] = await run(`select count(*)::integer as total from ${source} t ${conditions.length ? `where ${conditions.join(" and ")}` : ""}`);
        const from = Number(node.offset ?? 0);
        response.headers = { "content-range": `${result.n ? `${from}-${from + result.n - 1}` : "*"}/${total}` };
      }
      return response;
    }

    // With return=minimal nothing is read back, so the person needs no right to see the row they wrote.
    const back = prefer.includes("return=representation");
    const conditions = where("t", node.filters);
    const filter = conditions.length ? `where ${conditions.join(" and ")}` : "";
    let sql;
    if (request.method === "DELETE") sql = `delete from ${source} t ${filter}`;
    else {
      const list = Array.isArray(body) ? body : [body];
      const fields = [...new Set(list.flatMap(Object.keys))];
      if (!fields.length) return { status: 204 };
      const data = `json_populate_recordset(null::${source}, ${literal(JSON.stringify(list))}::json) j`;
      if (request.method === "PATCH") sql = `update ${source} t set ${fields.map((f) => `${id(f)} = j.${id(f)}`)} from ${data} ${filter}`;
      else {
        sql = `insert into ${source} as t (${fields.map(id)}) select ${fields.map((f) => `j.${id(f)}`)} from ${data}`;
        if (prefer.includes("resolution=")) {
          const target = params.get("on_conflict")?.split(",") ?? primaryKey.get(name);
          const set = fields.map((f) => `${id(f)} = excluded.${id(f)}`);
          sql += ` on conflict (${target.map(id)}) ${prefer.includes("merge-duplicates") ? `do update set ${set}` : "do nothing"}`;
        }
      }
    }
    const status = request.method === "POST" ? 201 : 200;
    if (!back) {
      await run(sql);
      return { status: request.method === "POST" ? 201 : 204 };
    }
    const written = `with w as (${sql} returning t.*) `;
    return answer(request, (await run(written + rows(select(name, "w", items, { filters: [], embedded: {} }))))[0], status);
  }

  const STATUS = { 42501: 403, 23503: 409, 23505: 409, 57014: 500 };

  /** Answers one request to /rest/v1 as `role`, for the account `userId` when somebody is signed in. */
  return async function handle(request, url, body, { role, userId }) {
    const path = url.pathname.replace("/rest/v1/", "").split("/");
    try {
      return await db.transaction(async (tx) => {
        await tx.exec(`set local role ${role}; select set_config('request.jwt.claim.sub', ${literal(userId ?? "")}, true)`);
        const run = async (sql) => (await tx.query(sql)).rows;
        const data = body ? JSON.parse(body) : {};
        if (path[0] !== "rpc") return await table(run, path[0], request, url.searchParams, data);
        const args = request.method === "POST" ? data : {};
        return await rpc(run, path[1], request, url.searchParams, args);
      });
    } catch (error) {
      const status = error.status ?? STATUS[error.code] ?? 400;
      if (!error.code) console.error(`[demo] ${request.method} ${url.pathname}${url.search}:`, error);
      return {
        status,
        body: JSON.stringify({
          code: error.code ?? "XX000",
          message: error.message,
          details: error.details ?? error.detail ?? null,
          hint: error.hint ?? null,
        }),
      };
    }
  };
}
