"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, MoonStar, UserRound } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";

const NAV_ITEMS = [
  { href: "/dashboard", label: "আজ", icon: MoonStar },
  { href: "/dashboard/progress", label: "অগ্রগতি", icon: BarChart3 },
  { href: "/dashboard/me", label: "আমি", icon: UserRound },
];

function Brand() {
  return (
    <Link
      href="/"
      aria-label="রিজালুল-ফজর মূল পাতা"
      className="flex min-h-11 shrink-0 items-center gap-2.5"
    >
      <Image
        src="/images/ikss/ikss-logo.jpg"
        alt="JUST IKSS"
        width={36}
        height={36}
        className="h-9 w-9 rounded-lg border border-border object-cover"
      />
      <span className="leading-tight">
        <span className="block text-sm font-semibold text-text">রিজালুল-ফজর</span>
        <span className="block text-xs text-muted">JUST IKSS</span>
      </span>
    </Link>
  );
}

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface lg:hidden">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4">
        <Brand />
        <NotificationBell variant="nav" />
      </div>
    </header>
  );
}

export function DesktopTopNav() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    for (const item of NAV_ITEMS) router.prefetch(item.href);
  }, [router]);

  return (
    <header className="sticky top-0 z-40 hidden border-b border-border bg-surface lg:block">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-8 px-6">
        <Brand />
        <nav aria-label="প্রধান নেভিগেশন" className="flex items-center gap-6">
          {NAV_ITEMS.map((item) => {
            const isActive = item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 px-1 text-base font-medium ${
                  isActive
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-text"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <NotificationBell variant="nav" />
      </div>
    </header>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    for (const item of NAV_ITEMS) router.prefetch(item.href);
  }, [router]);

  return (
    <nav
      aria-label="প্রধান নেভিগেশন"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid h-[72px] max-w-md grid-cols-3">
        {NAV_ITEMS.map((item) => {
          const isActive = item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[64px] items-center justify-center gap-1.5 text-sm font-medium ${
                isActive ? "text-accent" : "text-muted hover:text-text"
              }`}
            >
              <Icon className="h-5 w-5" strokeWidth={isActive ? 2.3 : 1.8} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
