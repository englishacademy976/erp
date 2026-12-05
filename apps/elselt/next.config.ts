import { securityHeaders } from "@eam/server/headers";
import type { NextConfig } from "next";

// The public admissions site: one page where anyone leaves their name and phone. It has no sign-in and reads nothing back.
const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  poweredByHeader: false,
  devIndicators: false,
  // Turbopack's disk cache once served an old globals.css to the live student site (see apps/suragch/next.config.ts).
  experimental: { turbopackFileSystemCacheForDev: false, turbopackFileSystemCacheForBuild: false },
  transpilePackages: ["@eam/db", "@eam/server", "@eam/ui"],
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
