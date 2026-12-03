import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, sessionCookieOptions, supabasePublishableKey, supabaseUrl } from "./env";

export type SessionOptions = {
  /** Paths a signed-out visitor may open (each also covers its sub-paths). */
  publicPaths: readonly string[];
  /** Roles this app serves. A signed-in account with another role (from the token's app_metadata) is sent away. */
  roles: readonly string[];
  /** Where accounts that belong to the other app are sent (a public path of this app). */
  wrongAppPath: string;
};

/**
 * For each app's proxy.ts: refreshes the Supabase session cookie, sends signed-out visitors to /login and accounts of
 * the other app away. These are optimistic checks on the token only; authorization happens in the data access layer
 * (requireUser/requireRole, which read the role from the database) and in row-level security.
 */
export async function updateSession(request: NextRequest, { publicPaths, roles, wrongAppPath }: SessionOptions) {
  const { pathname, search } = request.nextUrl;
  const isPublic = publicPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!isSupabaseConfigured) {
    return isPublic ? NextResponse.next() : NextResponse.redirect(new URL("/setup", request.url));
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Do not put code between createServerClient and getClaims: it validates and refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  const signedIn = Boolean(claims?.sub);
  const role = (claims?.app_metadata as { role?: string } | undefined)?.role;

  if (!signedIn && !isPublic) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(url);
  }
  if (signedIn && role && !roles.includes(role) && !isPublic) {
    return NextResponse.redirect(new URL(wrongAppPath, request.url));
  }
  if (signedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return response;
}
