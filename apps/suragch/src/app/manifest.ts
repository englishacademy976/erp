import type { MetadataRoute } from "next";
import { ACADEMY } from "@/lib/academy";

/** What a phone needs to keep the site on its home screen and open it like an app (components/install-app.tsx offers it). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: ACADEMY.name,
    short_name: "EAM",
    description: "Өдрийн үг, даалгавар, хичээл, ахиц",
    lang: "mn",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
