import type { Metadata, Viewport } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ফজর ক্যাম্পেইনস | ৫ ওয়াক্ত নামাজ ও আমলের মুহাসাবা",
  description:
    "প্রতিদিনের ৫ ওয়াক্ত নামাজ, সুন্নত, জামাত ও ফজর ক্যাম্পেইন ধারাবাহিকতা ট্র্যাক করার সহজ বাংলা অ্যাপ।",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0e5b3a",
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
      className={`${hindSiliguri.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full bg-[#f5f3ec] text-[#1a241d] flex flex-col">
        {children}
      </body>
    </html>
  );
}
