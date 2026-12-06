"use client";

import { Bell, Calendar, ChevronDown, CircleHelp, CloudOff } from "lucide-react";
import { DashboardBrand } from "@/components/BottomNav";
import { ThemeToggle } from "@/components/ThemeToggle";
import { bn } from "@/lib/i18n/todayBn";

const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(" ");

export interface TodayAppBarProps {
  isOffline?: boolean;
  unreadCount?: number;
  onOpenHelp: () => void;
  onOpenNotifications: () => void;
  className?: string;
}

/**
 * Unified mobile top header for the Today screen, matching Progress and Me
 * (`রিজালুল-ফজর · JUST IKSS` brand + theme + help + notifications) so switching
 * tabs never shifts the app chrome.
 */
export function TodayAppBar({
  isOffline = false,
  unreadCount = 0,
  onOpenHelp,
  onOpenNotifications,
  className,
}: TodayAppBarProps) {
  const bellLabel =
    unreadCount > 0
      ? `${bn.appBar.notifications}, ${bn.appBar.unread(unreadCount)}`
      : bn.appBar.notifications;

  return (
    <header
      className={cx(
        "border-b border-[var(--line)] bg-[var(--paper)]/95 backdrop-blur-xs",
        className
      )}
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="mx-auto flex h-16 w-full items-center justify-between gap-2 px-4">
        <DashboardBrand />

        <div className="flex shrink-0 items-center gap-1.5">
          {isOffline ? (
            <span
              role="img"
              aria-label={bn.appBar.offline}
              className="inline-grid size-11 place-items-center text-[var(--ink-muted)]"
            >
              <CloudOff aria-hidden="true" className="size-5" />
            </span>
          ) : null}
          <ThemeToggle variant="nav" />
          <button
            type="button"
            onClick={onOpenHelp}
            aria-label={bn.appBar.help}
            title={bn.appBar.help}
            className="inline-grid size-11 place-items-center rounded-full border border-[var(--line,var(--border))] bg-[var(--surface,transparent)] text-[var(--ink,var(--text))] transition-colors hover:bg-[var(--surface-quiet,var(--surface-2))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand,var(--accent))]"
          >
            <CircleHelp aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={bellLabel}
            title={bellLabel}
            className="relative inline-grid size-11 place-items-center rounded-full border border-[var(--line,var(--border))] bg-[var(--surface,transparent)] text-[var(--ink,var(--text))] transition-colors hover:bg-[var(--surface-quiet,var(--surface-2))] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand,var(--accent))]"
          >
            <Bell aria-hidden="true" className="size-5" />
            {unreadCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-2.5 right-2.5 size-2.5 rounded-full bg-[var(--brand)] ring-2 ring-[var(--surface)]"
              />
            ) : null}
          </button>
        </div>
      </div>
    </header>
  );
}

export interface TodayMobileDateChipProps {
  /** e.g. "রবিবার, ৬ ডিসেম্বর ২০২৬" */
  dateLabelBn: string;
  /** e.g. "২৬ জুন ১৪৪৮ হি." (optional) */
  hijriLabelBn?: string;
  onOpenDatePicker: () => void;
}

/**
 * Clickable date + Hijri pill inside the mobile Sky Band, keeping the top bar
 * dedicated to unified app navigation and actions.
 */
export function TodayMobileDateChip({
  dateLabelBn,
  hijriLabelBn,
  onOpenDatePicker,
}: TodayMobileDateChipProps) {
  return (
    <button
      type="button"
      onClick={onOpenDatePicker}
      aria-label={`${dateLabelBn}, ${bn.appBar.pickDate}`}
      className="rf-sky-btn rf-sky-pill rf-sky-text inline-flex min-h-9 max-w-full items-center gap-2 rounded-full px-3.5 py-1 text-center shadow-xs"
    >
      <Calendar aria-hidden="true" className="size-3.5 shrink-0 opacity-85" />
      <span className="min-w-0 truncate text-[12.5px] leading-5 font-semibold">
        {dateLabelBn}
        {hijriLabelBn ? (
          <span className="rf-sky-muted font-normal opacity-85"> · {hijriLabelBn}</span>
        ) : null}
      </span>
      <ChevronDown aria-hidden="true" className="size-3.5 shrink-0 opacity-80" />
    </button>
  );
}
