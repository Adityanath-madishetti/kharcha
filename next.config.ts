import type { NextConfig } from "next";

// Security headers for the public site: no framing (clickjacking), no MIME
// sniffing, no full URLs leaked to other sites, and the camera and microphone
// only for Kharcha itself (bill photos, voice). Vercel adds HSTS.
const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=()" },
];

// cacheComponents is off on purpose (DECISIONS D22): every page here reads the
// Supabase session cookie, which under cacheComponents must stream behind
// <Suspense>. Plain dynamic rendering is simpler and fast enough.
const nextConfig: NextConfig = {
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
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
