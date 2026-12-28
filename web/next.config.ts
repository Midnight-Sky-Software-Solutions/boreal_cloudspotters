import type { NextConfig } from "next";
import { resolveCmsEnv } from "./src/cms/config";

const config: NextConfig = {
  // The repo root has its own lockfile (for Sanity Functions); keep Next.js rooted in web/.
  turbopack: { root: import.meta.dirname },
  async headers() {
    // Browsers ignore X-Frame-Options when frame-ancestors is present, so only these paths become frameable,
    // and only by the Studio.
    const studioUrl = resolveCmsEnv(process.env)?.studioUrl;
    const studioFraming = studioUrl
      ? ["/posts/:path*", "/pages/:path*", "/faq"].map((source) => ({
          source,
          headers: [{ key: "Content-Security-Policy", value: `frame-ancestors ${new URL(studioUrl).origin}` }],
        }))
      : [];
    return [
      ...studioFraming,
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default config;
