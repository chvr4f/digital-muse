import type { MetadataRoute } from "next";

/** Lets an artist keep the Studio on their phone's home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/studio",
    name: "Muse",
    short_name: "Muse",
    description: "Your own 3D museum: upload your work, hang it, and share one link.",
    start_url: "/studio",
    scope: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#09090b",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Upload artworks", url: "/studio/artworks" },
      { name: "Arrange a room", url: "/studio/rooms" },
    ],
  };
}
