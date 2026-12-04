import { securityHeaders } from "@eam/server/headers";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  poweredByHeader: false,
  devIndicators: false, // it sat on the menu; errors still show
  // Its own session cookie: on localhost both apps share a host, and one name would sign each in as the other.
  env: { SESSION_COOKIE: process.env.SESSION_COOKIE ?? "eam-suragch" },
  // Turbopack's disk cache kept serving an old globals.css: after a restart of the dev server, and on 2026-12-04 to the live site,
  // where Vercel had kept it from the build before.
  experimental: { turbopackFileSystemCacheForDev: false, turbopackFileSystemCacheForBuild: false },
  transpilePackages: ["@eam/core", "@eam/db", "@eam/server", "@eam/ui"],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          dev: process.env.NODE_ENV === "development",
          preview: process.env.VERCEL_ENV === "preview",
          reportUri: "/api/csp-report",
        }),
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
