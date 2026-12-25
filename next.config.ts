import type { NextConfig } from "next";

/** On every response. The Content-Security-Policy is set per page in proxy.ts (see lib/csp.ts). */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // the microphone is for recording an audio guide in the Studio
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
  // browsers ignore this over plain http, so localhost is unaffected
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // `next dev` keeps the documentation note in AGENTS.md; it shouldn't add its own upgrade instructions there
    agentUpgrade: false,
  },
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      // the scene's files change name or not at all: keep them, and check once a day in case one is replaced
      {
        source: "/:dir(models|draco|rooms|demo|stills)/:file+",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
  async redirects() {
    return [
      // Upgrade links point at /pricing; for now that is the membership section of the landing page.
      { source: "/pricing", destination: "/#membership", permanent: false },
    ];
  },
};

export default nextConfig;
