import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // src/proxy.ts guards every /api request, and Next then buffers the body and silently cuts it
    // at this size (10 MB by default). Keep it above the largest upload: the 220 MiB import cap
    // (src/server/archive.ts); the routes refuse anything over their own caps with 413.
    proxyClientMaxBodySize: "240mb",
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
