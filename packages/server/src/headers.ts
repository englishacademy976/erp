// Security headers for both apps' next.config.ts. No "server-only" import: next.config.ts runs outside React.
//
// The Content-Security-Policy allows inline scripts: the bundled Next.js 16 docs say nonce-based CSP needs fully dynamic
// rendering and is incompatible with Partial Prerendering, which both apps rely on (cacheComponents). Everything else is
// locked down: no third-party script, frame, font or connection origins, no framing of our pages, no plugins, and
// forms may only post back to the app. Session cookies are httpOnly, so even injected script could not read them.

export type HeaderOptions = {
  /** next dev needs eval and a websocket for hot reload. */
  dev: boolean;
  /** Vercel preview deployments load the Vercel toolbar from vercel.live. */
  preview: boolean;
  /** Where browsers send CSP violation reports. */
  reportUri?: string;
};

export function contentSecurityPolicy({ dev, preview, reportUri }: HeaderOptions): string {
  const vercelLive = preview ? " https://vercel.live" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}${vercelLive}`,
    `style-src 'self' 'unsafe-inline'${vercelLive}`,
    `img-src 'self' data: blob:${preview ? " https://vercel.live https://vercel.com" : ""}`,
    `font-src 'self' data:${preview ? " https://vercel.live https://assets.vercel.com" : ""}`,
    `connect-src 'self'${dev ? " ws: wss:" : ""}${preview ? " https://vercel.live wss://ws-us3.pusher.com" : ""}`,
    `frame-src ${preview ? "https://vercel.live" : "'none'"}`,
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    // No upgrade-insecure-requests: HSTS already keeps browsers on https, and the directive breaks `next start` on http://localhost.
    ...(reportUri ? [`report-uri ${reportUri}`] : []),
  ].join("; ");
}

export function securityHeaders(options: HeaderOptions): { key: string; value: string }[] {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
  ];
}
