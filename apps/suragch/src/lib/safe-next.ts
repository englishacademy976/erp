/** Where to go after signing in: only a path on this site (the URL API also catches `/\evil.com`). */
export function safeNext(next?: string | null) {
  if (!next) return "/";
  try {
    const url = new URL(next, "http://local.invalid");
    return url.origin === "http://local.invalid" ? `${url.pathname}${url.search}` : "/";
  } catch {
    return "/";
  }
}
