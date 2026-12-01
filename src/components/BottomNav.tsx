"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Flame, Home, MoonStar, UserRound } from "lucide-react";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import { toBanglaNumber } from "@/lib/scoring";
import { NotificationBell } from "@/components/NotificationBell";

const NAV_ITEMS = [
  { href: "/", label: "মূল পাতা", icon: Home },
  { href: "/dashboard", label: "আজ", icon: MoonStar },
  { href: "/dashboard/progress", label: "অগ্রগতি", icon: BarChart3 },
  { href: "/dashboard/me", label: "আমি", icon: UserRound },
];

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return href === "/dashboard"
    ? pathname === "/dashboard"
    : pathname.startsWith(href);
}

export function DesktopTopNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [campaignDays, setCampaignDays] = useState(DEFAULT_CAMPAIGN_DAYS);

  useEffect(() => {
    for (const item of NAV_ITEMS) {
      router.prefetch(item.href);
    }
    let active = true;
    fetch("/api/campaign", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { campaignDays?: number } | null) => {
        if (active && data?.campaignDays) {
          setCampaignDays(data.campaignDays);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <header className="glass-nav-surface sticky top-0 z-40 hidden border-b border-[#e8e3d7] shadow-[0_4px_20px_rgba(14,91,58,0.05)] lg:block">
      <div className="mx-auto flex h-15 max-w-5xl items-center justify-between gap-4 px-4">
        <Link
          href="/"
          title="মূল পাতায় যান"
          className="flex items-center gap-2.5 transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-[#e8e3d7] bg-white p-0.5 shadow-xs">
            <Image
              src="/images/ikss/ikss-logo.jpg"
              alt="JUST IKSS"
              width={36}
              height={36}
              className="h-full w-full rounded-lg object-contain"
            />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-bold text-[#1a241d]">রিজালুল-ফজর</p>
            <p className="text-[11px] font-medium text-[#667068]">JUST IKSS</p>
          </div>
        </Link>

        <nav
          aria-label="প্রধান নেভিগেশন"
          className="flex items-center gap-1 rounded-full border border-[#ebe6da] bg-[#faf8f3] p-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = isNavItemActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? "bg-[#e7f3ec] text-[#0e5b3a] shadow-xs"
                    : "text-[#667068] hover:bg-white hover:text-[#1a241d]"
                }`}
              >
                <Icon className="h-4 w-4" strokeWidth={isActive ? 2.3 : 1.9} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <NotificationBell variant="nav" />
          <Link
            href="/dashboard/progress"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#ebe6da] bg-[#faf8f3] px-3 py-1.5 text-xs font-semibold text-[#0e5b3a] transition-colors hover:bg-[#e7f3ec]"
          >
            <Flame className="h-3.5 w-3.5 text-[#c59b27]" />
            <span>{toBanglaNumber(campaignDays)} দিন ফজর লক্ষ্য</span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  // Warm the tab routes so switching tabs feels instant.
  useEffect(() => {
    for (const item of NAV_ITEMS) {
      router.prefetch(item.href);
    }
  }, [router]);

  return (
    <nav
      aria-label="প্রধান নেভিগেশন"
      className="gpu-layer fixed inset-x-0 bottom-0 z-40 md:bottom-5 md:px-4 lg:hidden"
    >
      <div className="glass-nav-surface mx-auto flex w-full max-w-lg items-center justify-around border-t border-[#e8e3d7] px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:max-w-md md:justify-center md:gap-2 md:rounded-full md:border md:px-3 md:py-2 md:pb-2 md:shadow-[0_10px_30px_rgba(14,91,58,0.16)]">
        {NAV_ITEMS.map((item) => {
          const isActive = isNavItemActive(pathname, item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex min-h-[44px] min-w-[64px] flex-col items-center justify-center gap-0.5 px-3 py-1 transition-transform duration-100 active:scale-[0.96] md:min-w-0 md:flex-row md:gap-2 md:rounded-full md:px-4 md:py-1.5"
            >
              <span
                className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors md:h-7 md:w-7 ${
                  isActive
                    ? "bg-[#e7f3ec] text-[#0e5b3a]"
                    : "text-[#667068] hover:bg-stone-100"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.9} />
              </span>
              <span
                className={`text-xs font-semibold md:text-[13px] ${
                  isActive ? "text-[#0e5b3a]" : "text-[#667068]"
                }`}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
