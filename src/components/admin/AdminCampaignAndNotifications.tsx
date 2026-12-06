"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  AlertTriangle,
  BellPlus,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Megaphone,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import {
  calculateCampaignDayProgress,
  DEFAULT_CAMPAIGN_DAYS,
  DEFAULT_CAMPAIGN_TITLE,
} from "@/lib/campaign";
import { toBanglaNumber } from "@/lib/scoring";
import type {
  AdminNotificationRecord,
  AdminUserStat,
  CampaignSettings,
  NotificationKind,
} from "@/types/amal";

const CAMPAIGN_PRESETS = [30, 40, 21, 15];

const KIND_OPTIONS: Array<{ value: NotificationKind; label: string }> = [
  { value: "info", label: "সাধারণ ঘোষণা" },
  { value: "campaign", label: "ক্যাম্পেইন" },
  { value: "reminder", label: "রিমাইন্ডার" },
  { value: "urgent", label: "জরুরি বিজ্ঞপ্তি" },
];

export interface PrefillAdminNotification {
  recipientId: string;
  kind?: NotificationKind;
  title: string;
  message: string;
  nonce: number;
}

interface AdminCampaignAndNotificationsProps {
  todayStr: string;
  users: AdminUserStat[];
  onCampaignSaved?: (days: number) => void;
  prefillNotification?: PrefillAdminNotification | null;
}

export function AdminCampaignAndNotifications({
  todayStr,
  users,
  onCampaignSaved,
  prefillNotification,
}: AdminCampaignAndNotificationsProps) {
  const [campaignDays, setCampaignDays] = useState(DEFAULT_CAMPAIGN_DAYS);
  const [campaignTitle, setCampaignTitle] = useState(DEFAULT_CAMPAIGN_TITLE);
  const [startDate, setStartDate] = useState("");
  const [announcementText, setAnnouncementText] = useState("");
  const [campaignTableReady, setCampaignTableReady] = useState(true);
  const [savingCampaign, setSavingCampaign] = useState(false);
  const [campaignFeedback, setCampaignFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [recipientId, setRecipientId] = useState("");
  const [notifKind, setNotifKind] = useState<NotificationKind>("info");
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifTableReady, setNotifTableReady] = useState(true);
  const [notifFeedback, setNotifFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [sentList, setSentList] = useState<AdminNotificationRecord[]>([]);

  useEffect(() => {
    if (!prefillNotification) return;
    queueMicrotask(() => {
      setRecipientId(prefillNotification.recipientId);
      setNotifKind(prefillNotification.kind ?? "reminder");
      setNotifTitle(prefillNotification.title);
      setNotifMessage(prefillNotification.message);
      setNotifFeedback(null);
      document
        .getElementById("admin-notification-center")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, [prefillNotification]);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/campaign", { cache: "no-store" }).catch(() => null),
      fetch("/api/admin/notifications", { cache: "no-store" }).catch(() => null),
    ]).then(async ([campRes, notifRes]) => {
      if (!active) return;
      if (campRes?.ok) {
        const c = (await campRes.json().catch(() => null)) as CampaignSettings | null;
        if (active && c) {
          setCampaignDays(c.campaignDays || DEFAULT_CAMPAIGN_DAYS);
          setCampaignTitle(c.campaignTitle || DEFAULT_CAMPAIGN_TITLE);
          setStartDate(c.startDate ?? "");
          setAnnouncementText(c.announcementText ?? "");
          setCampaignTableReady(c.tableReady !== false);
        }
      }

      if (notifRes?.ok) {
        const n = (await notifRes.json().catch(() => null)) as {
          notifications?: AdminNotificationRecord[];
          tableReady?: boolean;
        } | null;
        if (active && n) {
          setSentList(n.notifications ?? []);
          setNotifTableReady(n.tableReady !== false);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveCampaign(event: FormEvent) {
    event.preventDefault();
    setCampaignFeedback(null);

    const parsedDays = Math.floor(Number(campaignDays));
    if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 365) {
      setCampaignFeedback({
        type: "err",
        text: "ক্যাম্পেইন সময়কাল ১ থেকে ৩৬৫ দিনের মধ্যে হতে হবে।",
      });
      return;
    }

    setSavingCampaign(true);
    try {
      const res = await fetch("/api/admin/campaign", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignDays: parsedDays,
          campaignTitle: campaignTitle.trim() || DEFAULT_CAMPAIGN_TITLE,
          startDate: startDate.trim() || null,
          announcementText: announcementText.trim(),
          syncAllProfiles: true,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | (CampaignSettings & { error?: string })
        | null;

      if (!res.ok || !json) {
        throw new Error(json?.error ?? "ক্যাম্পেইন সেটিংস সংরক্ষণ করা যায়নি।");
      }

      setCampaignDays(json.campaignDays);
      setCampaignTitle(json.campaignTitle);
      setStartDate(json.startDate ?? "");
      setAnnouncementText(json.announcementText ?? "");
      setCampaignTableReady(true);
      onCampaignSaved?.(json.campaignDays);
      setCampaignFeedback({
        type: "ok",
        text: `সফলভাবে সংরক্ষিত: বর্তমান ক্যাম্পেইন ${toBanglaNumber(json.campaignDays)} দিন।`,
      });
    } catch (err) {
      setCampaignFeedback({
        type: "err",
        text:
          err instanceof Error ? err.message : "সংরক্ষণ করতে সমস্যা হয়েছে।",
      });
    } finally {
      setSavingCampaign(false);
    }
  }

  async function handleSendNotification(event: FormEvent) {
    event.preventDefault();
    setNotifFeedback(null);

    if (!notifTitle.trim() || !notifMessage.trim()) {
      setNotifFeedback({
        type: "err",
        text: "শিরোনাম ও বার্তা উভয়ই লিখুন।",
      });
      return;
    }

    setSendingNotif(true);
    try {
      const res = await fetch("/api/admin/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: recipientId || null,
          kind: notifKind,
          title: notifTitle.trim(),
          message: notifMessage.trim(),
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
        notification?: AdminNotificationRecord;
      } | null;

      if (!res.ok || !json?.notification) {
        throw new Error(json?.error ?? "নোটিফিকেশন পাঠানো যায়নি।");
      }

      setSentList((prev) => [json.notification!, ...prev]);
      setNotifTitle("");
      setNotifMessage("");
      setNotifTableReady(true);
      setNotifFeedback({
        type: "ok",
        text: recipientId
          ? "নির্দিষ্ট সদস্যের কাছে নোটিফিকেশন পাঠানো হয়েছে।"
          : "সকল সদস্যের কাছে ঘোষণা পাঠানো হয়েছে।",
      });
    } catch (err) {
      setNotifFeedback({
        type: "err",
        text:
          err instanceof Error ? err.message : "নোটিফিকেশন পাঠানো ব্যর্থ হয়েছে।",
      });
    } finally {
      setSendingNotif(false);
    }
  }

  async function handleDeleteNotification(id: string) {
    const res = await fetch(
      `/api/admin/notifications?id=${encodeURIComponent(id)}`,
      { method: "DELETE" }
    ).catch(() => null);
    if (res?.ok) {
      setSentList((prev) => prev.filter((item) => item.id !== id));
    }
  }

  const dayProgress = calculateCampaignDayProgress(
    startDate || null,
    campaignDays,
    todayStr
  );

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* 1. Campaign Duration & Announcement Control */}
      <div className="surface p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
              <CalendarClock className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-text">
                ক্যাম্পেইন সময়কাল ও ঘোষণা
              </h2>
              <p className="text-[13px] text-muted">
                চলমান ফজর ক্যাম্পেইন কত দিনের হবে তা এখান থেকে নির্ধারণ করুন
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-[12px] font-semibold tabular-nums text-accent-ink">
            {toBanglaNumber(campaignDays)} দিন
          </span>
        </div>

        {!campaignTableReady && (
          <div className="notice notice-warning mt-3 flex items-start gap-2 text-[13px]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              ডাটাবেজে <code>campaign_settings</code> টেবিল এখনো তৈরি হয়নি।{" "}
              <code>supabase/schema.sql</code> রান করলে সেটিংস স্থায়ীভাবে সংরক্ষিত হবে।
            </span>
          </div>
        )}

        {dayProgress && (
          <div className="mt-3 rounded-xl border border-accent-line bg-accent-soft px-3 py-2 text-[13px] font-medium text-accent">
            {dayProgress.notStarted
              ? "ক্যাম্পেইন নির্ধারিত তারিখে শুরু হবে।"
              : dayProgress.isCompleted
                ? `${toBanglaNumber(campaignDays)} দিনের ক্যাম্পেইন সম্পন্ন হয়েছে।`
                : `আজ ক্যাম্পেইনের ${toBanglaNumber(dayProgress.dayNumber)}/${toBanglaNumber(campaignDays)}-তম দিন (বাকি ${toBanglaNumber(dayProgress.remainingDays)} দিন)`}
          </div>
        )}

        <form onSubmit={handleSaveCampaign} className="mt-4 space-y-3.5">
          <div>
            <span className="mb-1.5 block text-[13px] font-semibold text-text">
              ক্যাম্পেইন সময়কাল (দিন)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {CAMPAIGN_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCampaignDays(preset)}
                  className={`min-h-10 rounded-xl border px-3 py-1.5 text-[13px] font-semibold transition-colors ${
                    campaignDays === preset
                      ? "border-accent-line bg-accent-soft text-accent"
                      : "border-border bg-surface-2 text-muted hover:text-text"
                  }`}
                >
                  {toBanglaNumber(preset)} দিন
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={365}
                value={campaignDays}
                onChange={(e) => setCampaignDays(Number(e.target.value) || 30)}
                aria-label="কাস্টম ক্যাম্পেইন দিন"
                className="rf-input w-22 px-2.5 py-1.5 text-center text-[13px] font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-campaign-title"
                className="mb-1 block text-[13px] font-semibold text-text"
              >
                ক্যাম্পেইনের নাম
              </label>
              <input
                id="admin-campaign-title"
                type="text"
                maxLength={120}
                value={campaignTitle}
                onChange={(e) => setCampaignTitle(e.target.value)}
                className="rf-input px-3 py-2 text-[14px]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-campaign-start"
                className="mb-1 block text-[13px] font-semibold text-text"
              >
                শুরুর তারিখ (ঐচ্ছিক)
              </label>
              <input
                id="admin-campaign-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rf-input px-3 py-2 text-[14px]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-campaign-announcement"
              className="mb-1 block text-[13px] font-semibold text-text"
            >
              পিনড ব্যানার ঘোষণা (সবার ড্যাশবোর্ডে দেখাবে · ঐচ্ছিক)
            </label>
            <textarea
              id="admin-campaign-announcement"
              rows={2}
              maxLength={400}
              value={announcementText}
              onChange={(e) => setAnnouncementText(e.target.value)}
              placeholder="যেমন: ৩০ দিনের রিজালুল-ফজর ক্যাম্পেইন শুরু হয়েছে — প্রতিদিন ফজরের জামাতে অংশ নিন।"
              className="rf-input px-3 py-2 text-[14px]"
            />
          </div>

          {campaignFeedback && (
            <p
              role={campaignFeedback.type === "ok" ? "status" : "alert"}
              className={`notice flex items-center gap-1.5 text-[13px] font-medium ${
                campaignFeedback.type === "ok" ? "notice-success" : "notice-error"
              }`}
            >
              {campaignFeedback.type === "ok" && (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {campaignFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={savingCampaign}
            className="button button-primary w-full"
          >
            {savingCampaign ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Megaphone className="h-4 w-4" aria-hidden="true" />
            )}
            {savingCampaign ? "সংরক্ষণ হচ্ছে..." : "ক্যাম্পেইন সংরক্ষণ ও ঘোষণা করুন"}
          </button>
        </form>
      </div>

      {/* 2. One-way Admin Notification Center */}
      <div id="admin-notification-center" className="surface scroll-mt-24 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-bg text-warning">
              <BellPlus className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-text">
                নোটিফিকেশন পাঠান
              </h2>
              <p className="text-[13px] text-muted">
                একজন নির্দিষ্ট সদস্যকে অথবা একসাথে সবাইকে বিজ্ঞপ্তি পাঠান
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-surface-2 px-2.5 py-1 text-[12px] font-semibold tabular-nums text-muted">
            <Users className="h-3 w-3" aria-hidden="true" />
            প্রেরিত: {toBanglaNumber(sentList.length)}টি
          </span>
        </div>

        {!notifTableReady && (
          <div className="notice notice-warning mt-3 flex items-start gap-2 text-[13px]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              ডাটাবেজে <code>notifications</code> টেবিল এখনো তৈরি হয়নি।{" "}
              <code>supabase/schema.sql</code> রান করলে নোটিফিকেশন চালু হবে।
            </span>
          </div>
        )}

        <form onSubmit={handleSendNotification} className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="admin-notif-recipient"
                className="mb-1 block text-[13px] font-semibold text-text"
              >
                প্রাপক
              </label>
              <select
                id="admin-notif-recipient"
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                className="rf-input px-3 py-2 text-[14px]"
              >
                <option value="">সকল সদস্য</option>
                {users
                  .filter((u) => u.role !== "admin")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.email || "সদস্য"})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-notif-kind"
                className="mb-1 block text-[13px] font-semibold text-text"
              >
                ধরন
              </label>
              <select
                id="admin-notif-kind"
                value={notifKind}
                onChange={(e) =>
                  setNotifKind(e.target.value as NotificationKind)
                }
                className="rf-input px-3 py-2 text-[14px]"
              >
                {KIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-notif-title"
              className="mb-1 block text-[13px] font-semibold text-text"
            >
              শিরোনাম
            </label>
            <input
              id="admin-notif-title"
              type="text"
              maxLength={120}
              value={notifTitle}
              onChange={(e) => setNotifTitle(e.target.value)}
              placeholder="যেমন: আজকের ফজরের জামাতে বিশেষ দোয়া"
              className="rf-input px-3 py-2 text-[14px]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-notif-message"
              className="mb-1 block text-[13px] font-semibold text-text"
            >
              বার্তা
            </label>
            <textarea
              id="admin-notif-message"
              rows={2}
              maxLength={1000}
              value={notifMessage}
              onChange={(e) => setNotifMessage(e.target.value)}
              placeholder="সদস্যদের উদ্দেশ্যে সংক্ষিপ্ত ও স্পষ্ট বার্তা লিখুন..."
              className="rf-input px-3 py-2 text-[14px]"
            />
          </div>

          {notifFeedback && (
            <p
              role={notifFeedback.type === "ok" ? "status" : "alert"}
              className={`notice flex items-center gap-1.5 text-[13px] font-medium ${
                notifFeedback.type === "ok" ? "notice-success" : "notice-error"
              }`}
            >
              {notifFeedback.type === "ok" && (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {notifFeedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={sendingNotif}
            className="button button-primary w-full"
          >
            {sendingNotif ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            {sendingNotif ? "পাঠানো হচ্ছে..." : "নোটিফিকেশন পাঠান"}
          </button>
        </form>

        {sentList.length > 0 && (
          <div className="mt-4 border-t border-border pt-3">
            <p className="mb-2 text-[12px] font-semibold text-muted">
              সম্প্রতি পাঠানো বিজ্ঞপ্তি
            </p>
            <div className="max-h-40 space-y-2 overflow-y-auto pr-1">
              {sentList.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl border border-border bg-surface-2 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-semibold text-accent">
                        {item.recipientName}
                      </span>
                      <span className="truncate text-[13px] font-semibold text-text">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[13px] text-muted">
                      {item.message}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="নোটিফিকেশন মুছুন"
                    onClick={() => void handleDeleteNotification(item.id)}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-danger-bg hover:text-danger"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
