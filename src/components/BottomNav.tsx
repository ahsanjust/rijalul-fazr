"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, Home, UserRound } from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "আজ", icon: Home },
  { href: "/dashboard/progress", label: "অগ্রগতি", icon: BarChart3 },
  { href: "/dashboard/me", label: "আমি", icon: UserRound },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="প্রধান নেভিগেশন"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e8e3d7] bg-white/95 backdrop-blur-md"
    >
      <div className="mx-auto flex max-w-lg items-center justify-around px-4 py-2">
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
              className="flex flex-col items-center gap-1 px-4 py-1 transition-colors"
            >
              <span
                className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  isActive
                    ? "bg-[#e7f3ec] text-[#0e5b3a]"
                    : "text-[#667068] hover:bg-stone-100"
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.9} />
              </span>
              <span
                className={`text-xs font-semibold ${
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
