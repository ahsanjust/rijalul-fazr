import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: "রিজালুল-ফজর · JUST IKSS",
    short_name: "রিজালুল-ফজর",
    description:
      "JUST Islamic Knowledge Seekers' Society (JUST IKSS)-এর ৫ ওয়াক্ত নামাজ ও আমল ট্র্যাকার",
    start_url: "/dashboard",
    scope: "/",
    lang: "bn",
    dir: "ltr",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f5f3ec",
    theme_color: "#0e5b3a",
    categories: ["lifestyle", "education"],
    icons: [
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
