import type { Metadata, Viewport } from "next";
import { Amiri, Anek_Bangla, Hind_Siliguri } from "next/font/google";
import { CapacitorBridge } from "@/components/CapacitorBridge";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { SITE_URL } from "@/lib/siteConfig";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const anekBangla = Anek_Bangla({
  variable: "--font-anek",
  subsets: ["bengali", "latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  preload: false,
});

const amiri = Amiri({
  variable: "--font-amiri",
  subsets: ["arabic"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "রিজালুল-ফজর | JUST IKSS — ৫ ওয়াক্ত নামাজ ও আমল",
  description:
    "JUST Islamic Knowledge Seekers' Society (JUST IKSS)-এর ৫ ওয়াক্ত নামাজ, সুন্নত, জামাত ও ফজর আমলের সহজ বাংলা সঙ্গী।",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon?v=2", sizes: "192x192", type: "image/png" },
      { url: "/icon-512?v=2", sizes: "512x512", type: "image/png" },
    ],
    shortcut: [{ url: "/icon?v=2", type: "image/png" }],
    apple: [
      {
        url: "/icons/apple-touch-icon.png?v=2",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#176049" },
    { media: "(prefers-color-scheme: dark)", color: "#08090c" },
  ],
};

// Runs before first paint so the saved theme never flashes light-then-dark.
const THEME_BOOT_SCRIPT = `(function(){try{var p=localStorage.getItem("rf_theme");var m=window.matchMedia("(prefers-color-scheme: dark)").matches;var d=p==="dark"||(p!=="light"&&m);var t=d?"dark":"light";document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      suppressHydrationWarning
      className={`${hindSiliguri.variable} ${anekBangla.variable} ${amiri.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-canvas text-text flex flex-col">
        <a href="#main-content" className="skip-link">
          মূল অংশে যান
        </a>
        <PwaRegistrar />
        <CapacitorBridge />
        {children}
      </body>
    </html>
  );
}
