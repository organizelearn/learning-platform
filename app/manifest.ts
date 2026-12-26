import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Study Hub · Học tập cá nhân",
    short_name: "Study Hub",
    lang: "vi",
    start_url: "/hoc",
    id: "/hoc",
    scope: "/",
    display: "standalone",
    background_color: "#f7f8f5",
    theme_color: "#0a604e",
    icons: [
      ...[192, 512].map((size) => ({
        src: "/study-" + size + ".png",
        sizes: size + "x" + size,
        type: "image/png",
      })),
      // Full bleed, so a phone can cut its own shape without leaving a white rim.
      {
        src: "/study-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable" as const,
      },
    ],
  };
}
