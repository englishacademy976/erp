/** Where to go after signing in: only a path on this site (the URL API also catches `/\evil.com`). */
export function safeNext(next?: string | null) {
  if (!next) return "/";
  try {
    const url = new URL(next, "http://local.invalid");
    // "/.//evil.com" resolves to the path "//evil.com", which a browser reads as another site.
    if (url.origin !== "http://local.invalid" || url.pathname.startsWith("//")) return "/";
    return `${url.pathname}${url.search}`;
  } catch {
    return "/";
  }
}
