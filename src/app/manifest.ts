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
    background_color: "#f4f3ee",
    theme_color: "#176049",
    categories: ["lifestyle", "education"],
    icons: [
      {
        src: "/icon?v=2",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-maskable?v=2",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
