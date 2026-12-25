import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: SITE_URL,
  title: {
    default: "Muse — Your Art. Your Digital Museum.",
    template: "%s · Muse",
  },
  description:
    "Upload your work, hang it in a 3D museum of your own, and share one link. Free for one room and 20 works, for artists, studios and estates.",
  // Share previews. Title and description are left out on purpose: Next fills og:title,
  // og:description and the twitter:* fields from each page's own title and description.
  // The image comes from app/opengraph-image.tsx and is used for the Twitter card too.
  openGraph: {
    type: "website",
    siteName: "Muse",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
  },
};

// dark form controls and scrollbars, and the phone browser's own bar in the museum's ink
export const viewport: Viewport = { themeColor: "#09090b", colorScheme: "dark" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${cormorant.variable} ${inter.variable}`}>
      <body>{children}</body>
    </html>
  );
}
