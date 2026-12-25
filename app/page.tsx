import type { Metadata } from "next";
import Experience from "@/components/Experience";
import JsonLd from "@/components/ui/JsonLd";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <JsonLd
        data={{
          "@type": "WebApplication",
          name: "Muse",
          url: SITE_URL.href,
          applicationCategory: "DesignApplication",
          operatingSystem: "Any",
          description: "A 3D museum of your own: upload your work, hang it in rooms, and share one link.",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: "One room and 20 works, free" },
        }}
      />
      <Experience />
    </>
  );
}
