import type { MetadataRoute } from "next";

// Lets Kharcha be added to a phone's home screen and open full screen, like an
// app. Colours are the "Festive khata" plum band and cream page.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Kharcha",
    short_name: "Kharcha",
    description: "Reads handwritten Indian bills, knows what you've committed, and answers before you spend.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fff6e9",
    theme_color: "#9e1b4f",
    lang: "en-IN",
    categories: ["finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Snap a bill", url: "/add", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Say it", url: "/add?mode=say", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Can I afford this?", url: "/ask", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
