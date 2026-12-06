"use client";

import { Bell, ChevronDown, CircleHelp, CloudOff } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { bn } from "@/lib/i18n/todayBn";

const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(" ");

export interface TodayAppBarProps {
  /** e.g. "রবিবার, ৬ ডিসেম্বর ২০২৬" */
  dateLabelBn: string;
  /** e.g. "২৫ জমাদিউস সানি ১৪৪৮ হি." (optional) */
  hijriLabelBn?: string;
  isOffline?: boolean;
  unreadCount?: number;
  onOpenDatePicker: () => void;
  onOpenHelp: () => void;
  onOpenNotifications: () => void;
  className?: string;
}

/**
 * Sits on the sky and inherits --sky-text, so it reads correctly in all six
 * phases in both themes. Every control is a native button, at least 48px.
 */
export function TodayAppBar({
  dateLabelBn,
  hijriLabelBn,
  isOffline = false,
  unreadCount = 0,
  onOpenDatePicker,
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
      className={cx("rf-sky-text", className)}
      style={{ paddingTop: "env(safe-area-inset-top)" }}
    >
      <div className="flex min-h-14 items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenDatePicker}
          aria-label={`${dateLabelBn}, ${bn.appBar.pickDate}`}
          className="rf-sky-btn -ml-2 flex min-h-12 min-w-0 flex-col items-start justify-center rounded-2xl px-2 text-left"
        >
          <span className="flex max-w-full items-center gap-1 text-[16px] leading-6 font-semibold">
            <span className="truncate">{dateLabelBn}</span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
          </span>
          {hijriLabelBn ? (
            <span className="rf-sky-muted text-[14px] leading-[22px]">{hijriLabelBn}</span>
          ) : null}
        </button>

        <div className="-mr-2 flex shrink-0 items-center">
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
            <CircleHelp aria-hidden="true" className="size-6" />
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={bellLabel}
            className="rf-sky-btn relative grid size-12 place-items-center rounded-full"
          >
            <Bell aria-hidden="true" className="size-6" />
            {unreadCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute top-3 right-3 size-2.5 rounded-full bg-[var(--sky-text)] ring-2 ring-[var(--sky-from)]"
              />
            ) : null}
          </button>
        </div>
      </div>
    </header>
  );
}
