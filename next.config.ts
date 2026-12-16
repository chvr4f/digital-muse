import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Upgrade links point at /pricing; for now that is the membership section of the landing page.
      { source: "/pricing", destination: "/#membership", permanent: false },
    ];
  },
};

export default nextConfig;
