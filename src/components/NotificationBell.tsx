"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bell,
  CheckCheck,
  Loader2,
  Megaphone,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { DialogShell } from "@/components/ui";
import { getCache, isCacheFresh, setCache } from "@/lib/clientCache";
import { toBanglaNumber } from "@/lib/scoring";
import type { AppNotification, NotificationKind } from "@/types/amal";

const NOTIF_CACHE_KEY = "notifications:list";
const NOTIF_FRESH_MS = 60_000;

const KIND_META: Record<
  NotificationKind,
  { label: string; badgeClass: string }
> = {
  info: {
    label: "ঘোষণা",
    badgeClass: "bg-[#e7f3ec] text-[#0e5b3a]",
  },
  campaign: {
    label: "ক্যাম্পেইন",
    badgeClass: "bg-amber-50 text-[#8a6d12]",
  },
  reminder: {
    label: "মনে করানো",
    badgeClass: "bg-sky-50 text-sky-700",
  },
  urgent: {
    label: "জরুরি",
    badgeClass: "bg-red-50 text-red-700",
  },
};

function formatNotificationTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return "";
    return dt.toLocaleString("bn-BD", {
      timeZone: "Asia/Dhaka",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

interface NotificationBellProps {
  variant?: "header" | "nav";
  hideTrigger?: boolean;
  externalOpen?: boolean;
  onExternalOpenChange?: (open: boolean) => void;
  onUnreadCountChange?: (count: number) => void;
}

export function NotificationBell({
  variant = "header",
  hideTrigger = false,
  externalOpen,
  onExternalOpenChange,
  onUnreadCountChange,
}: NotificationBellProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen ?? internalOpen;
  const setOpen = (next: boolean) => {
    setInternalOpen(next);
    onExternalOpenChange?.(next);
  };
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>(
    () =>
      getCache<{ notifications?: AppNotification[] }>(NOTIF_CACHE_KEY)?.data
        ?.notifications ?? []
  );
  const [unreadCount, setUnreadCount] = useState(
    () =>
      Number(
        getCache<{ unreadCount?: number }>(NOTIF_CACHE_KEY)?.data?.unreadCount
      ) || 0
  );
  const [markingAll, setMarkingAll] = useState(false);

  const onUnreadCountChangeRef = useRef(onUnreadCountChange);
  useEffect(() => {
    onUnreadCountChangeRef.current = onUnreadCountChange;
  }, [onUnreadCountChange]);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return null;
      const json = (await res.json().catch(() => null)) as {
        notifications?: AppNotification[];
        unreadCount?: number;
      } | null;
      if (json && Array.isArray(json.notifications)) {
        setCache(NOTIF_CACHE_KEY, json);
      }
      return json;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    const cached = getCache<{
      notifications?: AppNotification[];
      unreadCount?: number;
    }>(NOTIF_CACHE_KEY)?.data;
    if (cached && Array.isArray(cached.notifications)) {
      onUnreadCountChangeRef.current?.(Number(cached.unreadCount) || 0);
    }
    if (isCacheFresh(NOTIF_CACHE_KEY, NOTIF_FRESH_MS)) {
      return () => {
        active = false;
      };
    }

    void fetchNotifications().then((json) => {
      if (!active || !json || !Array.isArray(json.notifications)) return;
      setNotifications(json.notifications);
      const nextUnread = Number(json.unreadCount) || 0;
      setUnreadCount(nextUnread);
      onUnreadCountChangeRef.current?.(nextUnread);
      setFetchError(false);
    });
    return () => {
      active = false;
    };
  }, [fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void fetchNotifications().then((json) => {
      if (!active) return;
      if (json && Array.isArray(json.notifications)) {
        setNotifications(json.notifications);
        setUnreadCount(Number(json.unreadCount) || 0);
        setFetchError(false);
      } else {
        setFetchError(true);
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [open, fetchNotifications]);

  async function handleRetryLoad() {
    setLoading(true);
    setFetchError(false);
    const json = await fetchNotifications();
    if (json && Array.isArray(json.notifications)) {
      setNotifications(json.notifications);
      const nextUnread = Number(json.unreadCount) || 0;
      setUnreadCount(nextUnread);
      onUnreadCountChange?.(nextUnread);
      setFetchError(false);
    } else {
      setFetchError(true);
    }
    setLoading(false);
  }

  async function markOneRead(item: AppNotification) {
    if (item.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      const res = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notificationId: item.id }),
      });
      if (!res.ok) throw new Error("Failed");
    } catch {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: false } : n))
      );
      setUnreadCount((c) => c + 1);
    }
  }

  async function handleMarkAllRead() {
    if (unreadCount === 0 || markingAll) return;
    setMarkingAll(true);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAll: true }),
      });
    } finally {
      setMarkingAll(false);
    }
  }

  const buttonClass = "button button-quiet icon-button relative";

  return (
    <>
      {!hideTrigger && (
        <button
          type="button"
          onClick={() => {
            if (notifications.length === 0) setLoading(true);
            setOpen(true);
          }}
          aria-label="বিজ্ঞপ্তি দেখুন"
          aria-expanded={open}
          aria-haspopup="dialog"
          title="অ্যাডমিন ঘোষণা ও বিজ্ঞপ্তি"
          className={buttonClass}
        >
          <Bell className="h-4.5 w-4.5" aria-hidden="true" />
          {variant === "header" && <span>বিজ্ঞপ্তি</span>}
          {unreadCount > 0 && (
            <span
              className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1 text-[11px] font-bold leading-[18px] ${
                variant === "header"
                  ? "bg-warning text-accent-ink"
                  : "absolute -top-0.5 -right-0.5 bg-accent text-accent-ink"
              }`}
            >
              {toBanglaNumber(unreadCount > 9 ? "9+" : unreadCount)}
            </span>
          )}
        </button>
      )}

      {open && (
        <DialogShell title="বিজ্ঞপ্তি ও ঘোষণা" onClose={() => setOpen(false)}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {unreadCount > 0
                ? `${toBanglaNumber(unreadCount)}টি অপঠিত বিজ্ঞপ্তি`
                : "সব বিজ্ঞপ্তি পড়া হয়েছে"}
            </p>
            {unreadCount > 0 && (
              <button
                type="button"
                disabled={markingAll}
                onClick={() => void handleMarkAllRead()}
                className="button button-secondary"
              >
                <CheckCheck className="h-4 w-4" aria-hidden="true" />
                সবগুলো পঠিত করুন
              </button>
            )}
          </div>
          <div className="space-y-2.5">
            {loading ? (
              <div className="flex items-center justify-center py-12 text-sm text-muted">
                <Loader2 className="mr-2 h-4 w-4 animate-spin text-accent" aria-hidden="true" />
                বিজ্ঞপ্তি লোড হচ্ছে...
              </div>
            ) : fetchError && notifications.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface-2 p-6 text-center">
                <p className="text-base font-semibold text-text">
                  বিজ্ঞপ্তি লোড করা যায়নি
                </p>
                <p className="mt-1 text-sm text-muted">
                  ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।
                </p>
                <button
                  type="button"
                  onClick={() => void handleRetryLoad()}
                  className="button button-secondary mt-4"
                >
                  আবার চেষ্টা করুন
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="rounded-xl border border-border bg-surface-2 p-6 text-center">
                <Sparkles className="mx-auto h-7 w-7 text-warning" aria-hidden="true" />
                <p className="mt-2 text-base font-semibold text-text">
                  এখনো কোনো বিজ্ঞপ্তি নেই
                </p>
                <p className="mt-1 text-sm text-muted">
                  অ্যাডমিন কোনো ঘোষণা বা মনে করানোর বার্তা পাঠালে এখানে দেখা যাবে।
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const meta = KIND_META[item.kind] ?? KIND_META.info;
                const isPersonal = Boolean(item.recipientId);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => void markOneRead(item)}
                    className={`block w-full rounded-xl border p-3.5 text-left transition-colors ${
                      !item.isRead
                        ? "border-accent-line bg-accent-soft"
                        : "border-border bg-surface hover:bg-surface-2"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {!item.isRead ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-accent-ink">
                            নতুন
                          </span>
                        ) : (
                          <span className="text-[12px] text-text-3">পঠিত</span>
                        )}
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] font-medium text-muted">
                          {isPersonal ? (
                            <>
                              <UserCheck className="h-3 w-3 text-accent" aria-hidden="true" />
                              ব্যক্তিগত
                            </>
                          ) : (
                            <>
                              <Megaphone className="h-3 w-3 text-warning" aria-hidden="true" />
                              সকলের জন্য
                            </>
                          )}
                        </span>
                      </div>
                      <span className="text-[12px] text-muted">
                        {formatNotificationTime(item.createdAt)}
                      </span>
                    </div>

                    <p className="mt-2 text-[15px] font-semibold text-text">
                      {item.title}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted">
                      {item.message}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </DialogShell>
      )}
    </>
  );
}
