import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "রিজালুল-ফজর · JUST IKSS",
    short_name: "রিজালুল-ফজর",
    description:
      "JUST Islamic Knowledge Seekers' Society (JUST IKSS)-এর ৫ ওয়াক্ত নামাজ ও আমল ট্র্যাকার",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#f5f3ec",
    theme_color: "#0e5b3a",
    icons: [
      {
        src: "/icon",
        sizes: "192x192",
        type: "image/png",
      },
    ],
  };
}
