import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      // members' own pages; "/me$" and not "/me", which would also match other addresses that start with it
      disallow: ["/studio", "/onboarding", "/me$", "/me/", "/admin", "/auth/"],
    },
    sitemap: new URL("/sitemap.xml", SITE_URL).href,
  };
}
