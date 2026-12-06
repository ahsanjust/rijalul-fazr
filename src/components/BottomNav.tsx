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

let dashboardShellsWarmed = false;

function warmDashboardShells(): void {
  if (dashboardShellsWarmed) return;
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (navigator.onLine === false || !("serviceWorker" in navigator)) return;

  dashboardShellsWarmed = true;
  navigator.serviceWorker.ready
    .then((registration) => {
      const target = registration.active ?? navigator.serviceWorker.controller;
      target?.postMessage({ type: "WARM_DASHBOARD_ROUTES" });
    })
    .catch(() => {
      // Best-effort offline shell warming only.
    });
}

function Brand() {
  return (
    <Link
      href="/dashboard"
      aria-label="রিজালুল-ফজর আজকের পাতা"
      className="group flex min-h-11 shrink-0 items-center gap-3"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-0.5 shadow-sm transition-transform duration-200 group-hover:scale-[1.03]">
        <Image
          src="/images/ikss/ikss-logo.jpg"
          alt="JUST IKSS"
          width={36}
          height={36}
          className="h-full w-full rounded-[9px] object-cover"
        />
      </span>
      <span className="leading-tight">
        <span className="block text-[15px] font-semibold tracking-tight text-text">
          রিজালুল-ফজর
        </span>
        <span className="block text-[11px] font-medium tracking-widest uppercase text-text-3">
          JUST IKSS
        </span>
      </span>
    </Link>
  );
}

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-canvas lg:hidden">
      <div className="mx-auto flex h-16 w-full items-center justify-between px-4">
        <Brand />
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-muted">
            <span className="live-dot" aria-hidden="true" />
            <span>যশোর</span>
          </span>
          <NotificationBell variant="nav" />
        </div>
      </div>
    </header>
  );
}

export function DesktopTopNav() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    for (const item of NAV_ITEMS) router.prefetch(item.href);
    warmDashboardShells();
  }, [router]);

  return (
    <header className="mx-auto hidden max-w-[1360px] px-8 pt-6 lg:block">
      <div className="flex items-center justify-between gap-6 border-b border-border pb-5">
        <Brand />

        <nav aria-label="প্রধান নেভিগেশন" className="flex items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`action-pill ${
                  isActive
                    ? "border-accent-line bg-accent-soft text-accent"
                    : ""
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-2 text-[13px] font-medium text-muted">
            <span className="live-dot" aria-hidden="true" />
            <span>আজকের হিসাব চালু</span>
          </span>
          <NotificationBell variant="nav" />
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    for (const item of NAV_ITEMS) router.prefetch(item.href);
    warmDashboardShells();
  }, [router]);

  return (
    <nav
      aria-label="প্রধান নেভিগেশন"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-canvas pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto grid h-[64px] max-w-md grid-cols-3 gap-1.5 px-3 py-1.5">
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
              aria-current={isActive ? "page" : undefined}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full text-sm font-semibold transition-colors ${
                isActive
                  ? "bg-accent-soft text-accent"
                  : "text-muted hover:text-text"
              }`}
            >
              <Icon
                className="h-4.5 w-4.5"
                strokeWidth={isActive ? 2.2 : 1.8}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
