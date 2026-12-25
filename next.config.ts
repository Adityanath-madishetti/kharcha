import type { NextConfig } from "next";

// cacheComponents is off on purpose (DECISIONS D22): every page here reads the
// Supabase session cookie, which under cacheComponents must stream behind
// <Suspense>. Plain dynamic rendering is simpler and fast enough.
const nextConfig: NextConfig = {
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
