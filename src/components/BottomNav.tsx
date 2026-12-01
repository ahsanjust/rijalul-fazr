"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Home, UserRound } from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "আজ", icon: Home },
  { href: "/dashboard/progress", label: "অগ্রগতি", icon: BarChart3 },
  { href: "/dashboard/me", label: "আমি", icon: UserRound },
];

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
      className="gpu-layer fixed inset-x-0 bottom-0 z-40 md:bottom-5 md:px-4"
    >
      <div className="mx-auto flex w-full max-w-lg items-center justify-around border-t border-[#e8e3d7] bg-white px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:max-w-md md:justify-center md:gap-2 md:rounded-full md:border md:px-3 md:py-2 md:pb-2 md:shadow-[0_10px_30px_rgba(14,91,58,0.16)]">
        {NAV_ITEMS.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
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
