import { securityHeaders } from "@eam/server/headers";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  poweredByHeader: false,
  // The dev disk cache kept serving an old globals.css after a restart, so colour changes did not show.
  experimental: { turbopackFileSystemCacheForDev: false },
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
