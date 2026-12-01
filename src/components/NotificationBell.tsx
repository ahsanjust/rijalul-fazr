"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCheck,
  Loader2,
  Megaphone,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { DialogShell } from "@/components/ui";
import { toBanglaNumber } from "@/lib/scoring";
import type { AppNotification, NotificationKind } from "@/types/amal";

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
    label: "রিমাইন্ডার",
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
}

export function NotificationBell({ variant = "header" }: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return null;
      const json = (await res.json().catch(() => null)) as {
        notifications?: AppNotification[];
        unreadCount?: number;
      } | null;
      return json;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    let active = true;
    void fetchNotifications().then((json) => {
      if (!active || !json || !Array.isArray(json.notifications)) return;
      setNotifications(json.notifications);
      setUnreadCount(Number(json.unreadCount) || 0);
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
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [open, fetchNotifications]);

  async function markOneRead(item: AppNotification) {
    if (item.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notificationId: item.id }),
    }).catch(() => null);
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
      <button
        type="button"
        onClick={() => {
          if (notifications.length === 0) setLoading(true);
          setOpen(true);
        }}
        aria-label="নোটিফিকেশন দেখুন"
        aria-expanded={open}
        aria-haspopup="dialog"
        title="অ্যাডমিন ঘোষণা ও নোটিফিকেশন"
        className={buttonClass}
      >
        <Bell className="h-3.5 w-3.5" />
        {variant === "header" && <span>বিজ্ঞপ্তি</span>}
        {unreadCount > 0 && (
          <span
            className={`inline-flex min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-bold leading-[18px] ${
              variant === "header"
                ? "bg-amber-400 text-[#073422]"
                : "absolute -top-1 -right-1 bg-[#0e5b3a] text-white"
            }`}
          >
            {toBanglaNumber(unreadCount > 9 ? "9+" : unreadCount)}
          </span>
        )}
      </button>

      {open && (
        <DialogShell title="নোটিফিকেশন ও ঘোষণা" onClose={() => setOpen(false)}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">{unreadCount > 0 ? `${toBanglaNumber(unreadCount)}টি অপঠিত বিজ্ঞপ্তি` : "সব বিজ্ঞপ্তি পড়া হয়েছে"}</p>
            {unreadCount > 0 && (
              <button type="button" disabled={markingAll} onClick={() => void handleMarkAllRead()} className="button button-secondary">
                <CheckCheck className="h-4 w-4" />সব পঠিত
              </button>
            )}
          </div>
          <div className="space-y-2.5">
              {loading ? (
                <div className="flex items-center justify-center py-12 text-xs text-[#667068]">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0e5b3a]" />
                  নোটিফিকেশন লোড হচ্ছে...
                </div>
              ) : notifications.length === 0 ? (
                <div className="mb-card p-6 text-center">
                  <Sparkles className="mx-auto h-7 w-7 text-[#c59b27]" />
                  <p className="mt-2 text-sm font-semibold text-[#1a241d]">
                    এখনো কোনো নোটিফিকেশন নেই
                  </p>
                  <p className="mt-1 text-xs text-[#667068]">
                    অ্যাডমিন কোনো ঘোষণা বা রিমাইন্ডার পাঠালে এখানে দেখা যাবে।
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
                      className={`mb-card block w-full p-3.5 text-left transition-colors ${
                        !item.isRead
                          ? "border-[#0e5b3a]/35 bg-[#f4faf6]"
                          : "bg-white hover:bg-[#faf8f3]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!item.isRead && (
                            <span
                              className="h-2 w-2 rounded-full bg-[#0e5b3a]"
                              aria-label="অপঠিত"
                            />
                          )}
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#faf8f3] px-2 py-0.5 text-[10px] font-medium text-[#667068]">
                            {isPersonal ? (
                              <>
                                <UserCheck className="h-3 w-3 text-[#0e5b3a]" />
                                ব্যক্তিগত
                              </>
                            ) : (
                              <>
                                <Megaphone className="h-3 w-3 text-[#c59b27]" />
                                সকলের জন্য
                              </>
                            )}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#667068]">
                          {formatNotificationTime(item.createdAt)}
                        </span>
                      </div>

                      <p className="mt-2 text-sm font-bold text-[#1a241d]">
                        {item.title}
                      </p>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-[#667068]">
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
