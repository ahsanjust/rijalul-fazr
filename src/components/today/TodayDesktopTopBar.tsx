"use client";

import { useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CircleHelp, CloudOff } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { bn } from "@/lib/i18n/todayBn";

export interface TodayDesktopTopBarProps {
  isOffline?: boolean;
  unreadCount?: number;
  onOpenHelp: () => void;
  onOpenNotifications: () => void;
}

const DESKTOP_TABS = [
  { href: "/dashboard", label: "আমল", active: true },
  { href: "/dashboard/progress", label: "মুহাসাবা", active: false },
  { href: "/dashboard/me", label: "প্রোফাইল", active: false },
];

export function TodayDesktopTopBar({
  isOffline = false,
  unreadCount = 0,
  onOpenHelp,
  onOpenNotifications,
}: TodayDesktopTopBarProps) {
  const router = useRouter();
  useEffect(() => {
    for (const tab of DESKTOP_TABS) router.prefetch(tab.href);
  }, [router]);

  const bellLabel =
    unreadCount > 0
      ? `${bn.appBar.notifications}, ${bn.appBar.unread(unreadCount)}`
      : bn.appBar.notifications;

  return (
    <header className="rf-sky-text mx-auto flex h-16 w-full max-w-[1100px] items-center justify-between gap-4 px-6">
      <Link
        href="/dashboard"
        aria-label="রিজালুল-ফজর আজকের পাতা"
        className="rf-sky-btn -ml-2 flex min-h-12 items-center gap-3 rounded-2xl px-2"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white/95 p-0.5 shadow-sm">
          <Image
            src="/images/ikss/ikss-logo.jpg"
            alt="JUST IKSS"
            width={32}
            height={32}
            className="h-full w-full rounded-[8px] object-cover"
          />
        </span>
        <span className="leading-tight">
          <span className="rf-display block text-[16px] font-semibold">রিজালুল-ফজর</span>
          <span className="rf-sky-muted block text-[11px] font-medium tracking-widest uppercase">
            JUST IKSS
          </span>
        </span>
      </Link>

      <nav aria-label="প্রধান নেভিগেশন" className="flex items-center gap-1.5 rounded-full bg-[var(--sky-chip-bg)] p-1">
        {DESKTOP_TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.active ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-full px-4 text-[15px] font-semibold transition-colors ${
              tab.active
                ? "bg-[var(--brand)] text-[var(--on-brand)] shadow-sm"
                : "text-[var(--sky-text)] hover:bg-[var(--sky-press)]"
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <div className="-mr-2 flex items-center">
        {isOffline ? (
          <span
            role="img"
            aria-label={bn.appBar.offline}
            className="grid size-12 place-items-center"
          >
            <CloudOff aria-hidden="true" className="size-5" />
          </span>
        ) : null}
        <ThemeToggle variant="sky" />
        <button
          type="button"
          onClick={onOpenHelp}
          aria-label={bn.appBar.help}
          className="rf-sky-btn grid size-12 place-items-center rounded-full"
        >
          <CircleHelp aria-hidden="true" className="size-5" />
        </button>
        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label={bellLabel}
          className="rf-sky-btn relative grid size-12 place-items-center rounded-full"
        >
          <Bell aria-hidden="true" className="size-5" />
          {unreadCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute top-3 right-3 size-2.5 rounded-full bg-[var(--sky-text)] ring-2 ring-[var(--sky-from)]"
            />
          ) : null}
        </button>
      </div>
    </header>
  );
}
