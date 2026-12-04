// A stand-in for Supabase Auth and Google: instead of asking for a Google account, it asks who you want to be.
import { peoplePage } from "./people-page.mjs";

const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const COOKIE = "eam_demo_person";
const HOUR = 3600;

/** The account a request's token belongs to. The demo answers only this computer and knows nobody real, so a signature would guard nothing. */
export function tokenUser(request) {
  const token = (request.headers.authorization ?? "").replace(/^Bearer /, "").split(".");
  if (token.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(token[1], "base64url").toString()).sub ?? null;
  } catch {
    return null;
  }
}

export function createAuth(db, sites) {
  const find = async (column, value) =>
    (
      await db.query(
        `select id, email, raw_app_meta_data, raw_user_meta_data, created_at, banned_until > now() as banned from auth.users where ${column} = $1`,
        [value],
      )
    )[0];
  const asUser = (u) => ({
    id: u.id,
    aud: "authenticated",
    role: "authenticated",
    email: u.email,
    app_metadata: u.raw_app_meta_data,
    user_metadata: { full_name: u.raw_user_meta_data.full_name },
    created_at: u.created_at,
  });
  async function session(u) {
    await db.query("update auth.users set last_sign_in_at = now() where id = $1", [u.id]);
    await db.query("insert into auth.identities (user_id, provider) select $1, 'google' where not exists (select 1 from auth.identities where user_id = $1)", [
      u.id,
    ]);
    const now = Math.floor(Date.now() / 1000);
    const claims = {
      sub: u.id,
      aud: "authenticated",
      role: "authenticated",
      iat: now,
      exp: now + 12 * HOUR,
      email: u.email,
      app_metadata: u.raw_app_meta_data,
    };
    return {
      access_token: `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ ...claims, session_id: u.id })}.${Buffer.from("demo").toString("base64url")}`,
      token_type: "bearer",
      expires_in: 12 * HOUR,
      expires_at: claims.exp,
      refresh_token: u.id,
      user: asUser(u),
    };
  }
  const refused = (error_code, msg, status = 400) => ({ status, body: JSON.stringify({ code: status, error_code, msg }) });
  const json = (value, status = 200) => ({ status, body: JSON.stringify(value) });

  /** Everyone who could sign in: the people the demo introduces first, then whoever was registered while it runs. */
  const people = () =>
    db.query(`
      select p.id, p.full_name, p.email, p.role, u.raw_user_meta_data ->> 'demo' as note, s.group_code
      from public.profiles p
      join auth.users u on u.id = p.id
      left join lateral (
        select g.code as group_code from public.students st join public.enrollments e on e.student_id = st.id and e.status = 'active'
        join public.groups g on g.id = e.group_id where st.profile_id = p.id order by g.start_date limit 1
      ) s on true
      where p.is_active
      order by u.raw_user_meta_data ->> 'demo' is null,
               array_position(array['director', 'admin', 'manager', 'info', 'teacher', 'engineer', 'student'], p.role::text),
               case when u.raw_user_meta_data ->> 'demo' is not null then length(p.email) end, u.created_at desc, p.email`);

  /** The admin API: the office and the engineer register people with it. */
  async function admin(request, path, input) {
    const userId = path[1];
    if (path[0] === "generate_link") {
      const user = await find("email", input.email);
      return user
        ? json({ ...asUser(user), hashed_token: user.id, action_link: "", email_otp: "", verification_type: "magiclink", redirect_to: "" })
        : refused("user_not_found", "No user", 404);
    }
    if (request.method === "POST") {
      if (await find("email", input.email)) return refused("email_exists", "Email exists", 422);
      const [{ id }] = await db.query(
        `insert into auth.users (email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at)
         values ($1, $2, '{"provider":"google"}', now()) returning id`,
        [input.email, JSON.stringify(input.user_metadata ?? {})],
      );
      return json(asUser(await find("id", id)));
    }
    const user = await find("id", userId);
    if (!user) return refused("user_not_found", "No user", 404);
    if (request.method === "DELETE") await db.query("delete from auth.users where id = $1", [userId]);
    if (request.method === "PUT") {
      const until = input.ban_duration && input.ban_duration !== "none" ? "2126-01-01" : null;
      await db.query(
        `update auth.users
         set raw_app_meta_data = raw_app_meta_data || $2::jsonb, banned_until = case when $3 then $4::timestamptz else banned_until end
         where id = $1`,
        [userId, JSON.stringify(input.app_metadata ?? {}), Boolean(input.ban_duration), until],
      );
    }
    return json(asUser((await find("id", userId)) ?? user));
  }

  const siteOf = (role) => (role === "student" ? sites.suragch : sites.dotood);

  return async function handle(request, url, body) {
    const path = url.pathname.replace(/^\/(auth\/v1\/)?/, "").split("/");
    const input = body && (request.headers["content-type"] ?? "").includes("json") ? JSON.parse(body) : {};

    // The front page, and one click from it into a site: the site's own Google button then comes back here with the choice remembered.
    if (url.pathname === "/") return { status: 200, html: peoplePage(await people()) };
    if (path[0] === "enter") {
      // By id from the front page, or by role: the first person of it.
      const user = (await people()).find((p) => p.id === path[1] || p.role === path[1]);
      const site = siteOf(user?.role);
      return {
        status: 302,
        headers: { location: `${site}/auth/google`, "set-cookie": `${COOKIE}=${user?.id}; Path=/auth/v1; HttpOnly; SameSite=Lax; Max-Age=30` },
      };
    }

    if (path[0] === "authorize") {
      const back = new URL(url.searchParams.get("redirect_to") ?? sites.dotood);
      if (!Object.values(sites).includes(back.origin)) return refused("validation_failed", "Unknown site");
      const chosen = url.searchParams.get("as") ?? (request.headers.cookie ?? "").match(new RegExp(`${COOKIE}=([\\w-]+)`))?.[1];
      const user = chosen && (await find("id", chosen));
      if (!user) {
        const here = (await people()).filter((p) => siteOf(p.role) === back.origin);
        const link = (id) => `${url.pathname}?${new URLSearchParams([...url.searchParams, ["as", id]])}`;
        return { status: 200, html: peoplePage(here, link) };
      }
      if (user.banned) back.searchParams.set("error_code", "user_banned");
      else back.searchParams.set("code", user.id);
      return { status: 302, headers: { location: back.href, "set-cookie": `${COOKIE}=; Path=/auth/v1; Max-Age=0` } };
    }
    if (path[0] === "token" || path[0] === "verify") {
      const user = await find("id", input.auth_code ?? input.refresh_token ?? input.token_hash);
      return user && !user.banned ? json(await session(user)) : refused("bad_jwt", "No such session", 403);
    }
    if (path[0] === "user") {
      const user = await find("id", tokenUser(request));
      return user ? json(asUser(user)) : refused("user_not_found", "No user", 403);
    }
    if (path[0] === "logout") return { status: 204 };
    if (path[0] === "admin") return admin(request, path.slice(1), input);
    if (url.pathname.endsWith("jwks.json")) return json({ keys: [] });
    return refused("not_found", "Not in the demo", 404);
  };
}
