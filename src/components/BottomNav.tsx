"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, CircleHelp, Sunrise, UserRound } from "lucide-react";
import { NotificationBell } from "@/components/NotificationBell";
import { ScoringGuideModal } from "@/components/ScoringGuideModal";
import { ThemeToggle } from "@/components/ThemeToggle";

const NAV_ITEMS = [
  { href: "/dashboard", label: "আমল", icon: Sunrise },
  { href: "/dashboard/progress", label: "মুহাসাবা", icon: BarChart3 },
  { href: "/dashboard/me", label: "প্রোফাইল", icon: UserRound },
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

export function DashboardBrand() {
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

function HeaderActions({ onOpenHelp }: { onOpenHelp?: () => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <ThemeToggle variant="nav" />
      {onOpenHelp ? (
        <button
          type="button"
          onClick={onOpenHelp}
          aria-label="হিসাব ও নিয়মাবলি"
          title="হিসাব ও নিয়মাবলি"
          className="inline-grid size-11 place-items-center rounded-full border border-[var(--line,var(--border))] bg-[var(--surface,transparent)] text-[var(--ink,var(--text))] transition-colors hover:bg-[var(--surface-quiet,var(--surface-2))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand,var(--accent))]"
        >
          <CircleHelp className="size-5" aria-hidden="true" />
        </button>
      ) : null}
      <NotificationBell variant="nav" />
    </div>
  );
}

export function MobileHeader({ onOpenHelp }: { onOpenHelp?: () => void } = {}) {
  const pathname = usePathname();
  if (pathname === "/dashboard") return null;

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--paper)]/95 backdrop-blur-xs lg:hidden">
      <div className="mx-auto flex h-16 w-full items-center justify-between px-4">
        <DashboardBrand />
        <HeaderActions onOpenHelp={onOpenHelp} />
      </div>
    </header>
  );
}

export function DesktopTopNav({ onOpenHelp }: { onOpenHelp?: () => void } = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => setPendingHref(null));
  }, [pathname]);

  useEffect(() => {
    for (const item of NAV_ITEMS) router.prefetch(item.href);
    warmDashboardShells();
  }, [router]);

  if (pathname === "/dashboard") return null;

  return (
    <header className="border-b border-[var(--line)] bg-[var(--paper)]">
      <div className="mx-auto hidden h-16 max-w-[1100px] items-center justify-between gap-4 px-6 lg:flex">
        <DashboardBrand />

        <nav
          aria-label="প্রধান নেভিগেশন"
          className="flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1"
        >
          {NAV_ITEMS.map((item) => {
            const matchesPath =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            const isActive = pendingHref ? pendingHref === item.href : matchesPath;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => {
                  if (!matchesPath) setPendingHref(item.href);
                }}
                aria-current={matchesPath ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-full px-4 text-[15px] font-semibold transition-colors ${
                  isActive
                    ? "bg-[var(--brand)] text-[var(--on-brand)] shadow-xs"
                    : "text-[var(--ink-muted)] hover:bg-[var(--surface-quiet)] hover:text-[var(--ink)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <HeaderActions onOpenHelp={onOpenHelp} />
      </div>
    </header>
  );
}

export function DashboardFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [helpOpen, setHelpOpen] = useState(false);
  const isToday = pathname === "/dashboard";

  if (isToday) {
    return (
      <div className="relative min-h-dvh">
        <main id="main-content" className="w-full">
          {children}
        </main>
      </div>
    );
  }

  return (
    <div className="rf-today-scope relative min-h-dvh bg-[var(--paper)] pb-[calc(64px+env(safe-area-inset-bottom)+12px)] lg:pb-16">
      <div className="relative z-[1]">
        <DesktopTopNav onOpenHelp={() => setHelpOpen(true)} />
        <MobileHeader onOpenHelp={() => setHelpOpen(true)} />
        <main id="main-content" className="w-full">
          {children}
        </main>
      </div>
      <BottomNav />
      {helpOpen ? <ScoringGuideModal onClose={() => setHelpOpen(false)} /> : null}
    </div>
  );
}

export function BottomNav({ embedded = false }: { embedded?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => setPendingHref(null));
  }, [pathname]);

  useEffect(() => {
    for (const item of NAV_ITEMS) router.prefetch(item.href);
    warmDashboardShells();
  }, [router]);

  if (!embedded && pathname === "/dashboard") return null;

  return (
    <nav
      aria-label="প্রধান নেভিগেশন"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--paper)]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xs lg:hidden"
    >
      <div className="mx-auto grid h-[64px] max-w-md grid-cols-3 gap-1.5 px-3 py-1.5">
        {NAV_ITEMS.map((item) => {
          const matchesPath =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href);
          const isActive = pendingHref ? pendingHref === item.href : matchesPath;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => {
                if (!matchesPath) setPendingHref(item.href);
              }}
              aria-current={matchesPath ? "page" : undefined}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-full text-[15px] font-semibold transition-colors ${
                isActive
                  ? "bg-[var(--brand-tint)] text-[var(--ink)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              <Icon
                className={`h-4.5 w-4.5 ${isActive ? "text-[var(--brand)]" : ""}`}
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
