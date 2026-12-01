import type { Metadata } from "next";
import { Hind_Siliguri } from "next/font/google";
import "./globals.css";

const hindSiliguri = Hind_Siliguri({
  variable: "--font-hind-siliguri",
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Rijalul-Fazr · JUST IKSS | ৫ ওয়াক্ত নামাজ ও আমলের মুহাসাবা",
  description:
    "রিজালুল-ফজর (JUST IKSS) — প্রতিদিনের ৫ ওয়াক্ত নামাজ, সুন্নত, জামাত ও ফজর ক্যাম্পেইন ধারাবাহিকতা ট্র্যাক করার সহজ বাংলা অ্যাপ।",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn" className={`${hindSiliguri.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#f5f3ec] text-[#1a241d] flex flex-col">
        {children}
      </body>
    </html>
  );
}
