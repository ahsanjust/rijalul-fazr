"use client";

import { FormEvent, useState, type KeyboardEvent } from "react";
import {
  BellPlus,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Mail,
  Send,
  ShieldCheck,
  Trash2,
  UserCog,
} from "lucide-react";
import { DialogShell } from "@/components/ui";
import { formatBanglaDateHeader, isPrayerDone, toBanglaNumber } from "@/lib/scoring";
import {
  AdminUserStat,
  EXTRA_AMAL_METADATA,
  Gender,
  MAX_DAILY_POINTS,
  NotificationKind,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
  UserRole,
} from "@/types/amal";

interface AdminUserDetailModalProps {
  user: AdminUserStat;
  onClose: () => void;
  onUserUpdated: (updated: AdminUserStat) => void;
  onUserDeleted: (userId: string) => void;
}

type ModalTab = "overview" | "logs" | "manage" | "notify";

function formatShortIsoDate(iso?: string | null): string {
  if (!iso) return "নেই";
  const datePart = iso.slice(0, 10);
  const formatted = formatBanglaDateHeader(datePart);
  return formatted.dateBn || datePart;
}

export function AdminUserDetailModal({
  user,
  onClose,
  onUserUpdated,
  onUserDeleted,
}: AdminUserDetailModalProps) {
  const [tab, setTab] = useState<ModalTab>("overview");
  const [editName, setEditName] = useState(user.full_name);
  const [editGender, setEditGender] = useState<Gender>(user.gender);
  const [editGoalDays, setEditGoalDays] = useState(user.fajr_goal_days);
  const [editRole, setEditRole] = useState<UserRole>(user.role);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifKind, setNotifKind] = useState<NotificationKind>("reminder");
  const [sendingNotif, setSendingNotif] = useState(false);
  const [notifStatus, setNotifStatus] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function handleSaveUser(event: FormEvent) {
    event.preventDefault();
    setFeedback(null);
    const trimmed = editName.trim();
    if (!trimmed) {
      setFeedback({ type: "err", text: "সদস্যের নাম খালি রাখা যাবে না।" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: user.id,
          full_name: trimmed,
          gender: editGender,
          fajr_goal_days: editGoalDays,
          role: editRole,
        }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
        user?: {
          id: string;
          full_name: string;
          gender: Gender;
          role: UserRole;
          fajr_goal_days: number;
        };
      } | null;

      if (!res.ok || !json?.user) {
        throw new Error(json?.error ?? "তথ্য সংরক্ষণ করা যায়নি।");
      }

      const nextUser: AdminUserStat = {
        ...user,
        full_name: json.user.full_name,
        gender: json.user.gender,
        role: json.user.role,
        fajr_goal_days: json.user.fajr_goal_days,
      };
      onUserUpdated(nextUser);
      setFeedback({ type: "ok", text: "সদস্যের তথ্য সফলভাবে আপডেট হয়েছে।" });
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "আপডেট ব্যর্থ হয়েছে।",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteUser() {
    setDeleting(true);
    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/users?userId=${encodeURIComponent(user.id)}`,
        { method: "DELETE" }
      );
      const json = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!res.ok) {
        throw new Error(json?.error ?? "সদস্য মুছে ফেলা যায়নি।");
      }
      onUserDeleted(user.id);
    } catch (err) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "মুছে ফেলা ব্যর্থ হয়েছে।",
      });
      setDeleting(false);
    }
  }

  function changeTabWithKeyboard(event: KeyboardEvent<HTMLButtonElement>, nextTab: ModalTab) {
    event.preventDefault();
    setTab(nextTab);
    requestAnimationFrame(() => document.getElementById(`admin-detail-${nextTab}-tab`)?.focus());
  }

  return (
    <DialogShell title={user.full_name} onClose={onClose}>
      <div className="mb-4 space-y-1 text-sm text-muted">
        {user.email && <p className="flex items-center gap-1.5"><Mail className="h-4 w-4 shrink-0" />{user.email}</p>}
        <p>{user.gender === "female" ? "মহিলা" : "পুরুষ"} · {user.authProvider === "google" ? "গুগল" : "ইমেইল"}</p>
        <p>যোগদান: {formatShortIsoDate(user.joined_at)} · সর্বশেষ লগইন: {formatShortIsoDate(user.lastSignInAt)}</p>
      </div>
        <div className="flex flex-wrap gap-2 border-b border-border pb-3" role="tablist" aria-label="সদস্যের বিভাগ">
          {(
            [
              { id: "overview", label: "পরিসংখ্যান" },
              {
                id: "logs",
                label: `দৈনিক হিসাব (${toBanglaNumber(user.recentLogs?.length ?? 0)})`,
              },
              { id: "manage", label: "এডিট ও নিয়ন্ত্রণ" },
              { id: "notify", label: "নোটিফিকেশন পাঠান" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              id={`admin-detail-${t.id}-tab`}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              aria-controls="admin-detail-panel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => setTab(t.id)}
              onKeyDown={(event) => {
                if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
                  const direction = event.key === "ArrowRight" ? 1 : -1;
                  const tabs: ModalTab[] = ["overview", "logs", "manage", "notify"];
                  const index = tabs.indexOf(t.id);
                  changeTabWithKeyboard(event, tabs[(index + direction + tabs.length) % tabs.length]);
                }
              }}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                tab === t.id
                  ? "border-accent bg-accent text-accent-ink"
                  : "border-border bg-surface-2 text-muted hover:border-border-strong hover:text-text"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div id="admin-detail-panel" role="tabpanel" aria-labelledby={`admin-detail-${tab}-tab`} className="pt-4">
          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-center sm:grid-cols-4">
                <div className="rounded-xl border border-border bg-surface-2 p-2.5">
                  <p className="text-base font-bold tabular-nums text-accent">
                    {toBanglaNumber(user.monthTotalPoints ?? 0)}
                  </p>
                  <p className="text-[12px] text-muted">মোট মাসিক পয়েন্ট</p>
                </div>
                <div className="rounded-xl border border-border bg-surface-2 p-2.5">
                  <p className="text-base font-bold tabular-nums text-accent">
                    {toBanglaNumber(user.monthAveragePoints ?? 0)}/
                    {toBanglaNumber(MAX_DAILY_POINTS)}
                  </p>
                  <p className="text-[12px] text-muted">
                    দৈনিক গড় ({toBanglaNumber(user.monthAverageScore)}%)
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface-2 p-2.5">
                  <p className="text-base font-bold tabular-nums text-text">
                    {toBanglaNumber(user.currentFajrStreak)} দিন
                  </p>
                  <p className="text-[12px] text-muted">
                    স্ট্রিক (সর্বোচ্চ {toBanglaNumber(user.bestFajrStreak)})
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-surface-2 p-2.5">
                  <p className="text-base font-bold tabular-nums text-text">
                    {toBanglaNumber(user.monthFullDays)} দিন
                  </p>
                  <p className="text-[12px] text-muted">
                    ৫/৫ পূর্ণ (জামাত {toBanglaNumber(user.monthJamatCount)})
                  </p>
                </div>
              </div>

              {user.monthExtraCounts && (
                <div className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                  {EXTRA_AMAL_METADATA.map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-border bg-surface-2 p-2.5"
                    >
                      <p className="text-sm font-bold tabular-nums text-accent">
                        {toBanglaNumber(user.monthExtraCounts[item.key])} দিন
                      </p>
                      <p className="mt-0.5 truncate text-[12px] text-muted">
                        {item.labelBn}
                      </p>
                    </div>
                  ))}
                  <div className="rounded-xl border border-border bg-surface-2 p-2.5">
                    <p className="text-sm font-bold tabular-nums text-accent">
                      {toBanglaNumber(user.monthWitrCount ?? 0)} দিন
                    </p>
                    <p className="mt-0.5 truncate text-[12px] text-muted">
                      বিতর
                    </p>
                  </div>
                </div>
              )}

              {user.todayNote?.trim() && (
                <div className="rounded-xl border border-accent-line bg-accent-soft p-3">
                  <p className="text-[12px] font-semibold text-accent">
                    আজকের নোট:
                  </p>
                  <p className="mt-1 text-sm text-text">{user.todayNote}</p>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-[13px] font-semibold text-text">
                  এই মাসের ওয়াক্তভিত্তিক হিসাব
                </p>
                {PRAYER_METADATA.map((meta) => {
                  const count = user.waqtCompletedCounts[meta.key];
                  const jamat = user.waqtJamatCounts[meta.key];
                  const todaySt = user.todayStatuses[meta.key];
                  return (
                    <div
                      key={meta.key}
                      className="flex flex-col items-start gap-1 rounded-xl border border-border px-3 py-2.5 text-[13px] sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="font-semibold text-text">
                        {meta.labelBn}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 text-muted sm:gap-3">
                        <span className="tabular-nums">
                          আদায়: {toBanglaNumber(count)} দিন (জামাত{" "}
                          {toBanglaNumber(jamat)})
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[12px] font-semibold ${PRAYER_STATUS_LABELS[todaySt].pillClass}`}
                        >
                          আজ: {PRAYER_STATUS_LABELS[todaySt].labelBn}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === "logs" && (
            <div className="space-y-2.5">
              {!user.recentLogs || user.recentLogs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface-2 p-6 text-center text-sm text-muted">
                  এই মাসে এখনো কোনো দৈনিক হিসাব পাওয়া যায়নি।
                </div>
              ) : (
                user.recentLogs.map((day) => {
                  const header = formatBanglaDateHeader(day.date);
                  return (
                    <div
                      key={day.date}
                      className="rounded-2xl border border-border bg-surface-2 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[13px] font-semibold text-text">
                          <CalendarDays className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                          {header.dateBn} ({header.weekdayBn})
                        </span>
                        <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-accent">
                          {toBanglaNumber(day.points)}/
                          {toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট (
                          {toBanglaNumber(day.score)}%)
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {PRAYER_METADATA.map((meta) => {
                          const st = day.statuses[meta.key];
                          const done = isPrayerDone(st);
                          return (
                            <span
                              key={meta.key}
                              title={`${meta.labelBn}: ${PRAYER_STATUS_LABELS[st].labelBn}`}
                              className={`rounded-full border px-2 py-0.5 text-[12px] font-semibold ${
                                done
                                  ? PRAYER_STATUS_LABELS[st].pillClass
                                  : "border-border bg-surface text-text-3"
                              }`}
                            >
                              {meta.labelBn}
                            </span>
                          );
                        })}
                        {day.extras.quran_recitation && (
                          <span className="rounded-full border border-accent-line bg-accent-soft px-2 py-0.5 text-[12px] font-semibold text-accent">
                            কুরআন ✓
                          </span>
                        )}
                        {day.extras.hadith_reading && (
                          <span className="rounded-full border border-accent-line bg-accent-soft px-2 py-0.5 text-[12px] font-semibold text-accent">
                            হাদীস ✓
                          </span>
                        )}
                        {day.extras.nafl_prayer && (
                          <span className="rounded-full border border-accent-line bg-accent-soft px-2 py-0.5 text-[12px] font-semibold text-accent">
                            নফল ✓
                          </span>
                        )}
                        {day.witrDone && (
                          <span className="rounded-full border border-border bg-surface px-2 py-0.5 text-[12px] font-semibold text-accent">
                            বিতর ✓
                          </span>
                        )}
                      </div>

                      {day.note.trim() && (
                        <p className="mt-2 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[13px] text-muted">
                          নোট: {day.note}
                        </p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === "manage" && (
            <div className="space-y-4">
              <form
                onSubmit={handleSaveUser}
                className="space-y-3.5 rounded-2xl border border-border bg-surface-2 p-4"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-text">
                  <UserCog className="h-4 w-4 text-accent" aria-hidden="true" />
                  সদস্যের প্রোফাইল ও ভূমিকা সম্পাদনা
                </div>

                <div>
                  <label className="mb-1 block text-[13px] font-semibold text-muted">
                    পূর্ণ নাম
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={80}
                    className="rf-input px-3 py-2 text-[14px]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-muted">
                      লিঙ্গ
                    </label>
                    <select
                      value={editGender}
                      onChange={(e) => setEditGender(e.target.value as Gender)}
                      className="rf-input px-3 py-2 text-[14px]"
                    >
                      <option value="male">পুরুষ</option>
                      <option value="female">মহিলা</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[13px] font-semibold text-muted">
                      ফজর লক্ষ্য (দিন)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={editGoalDays}
                      onChange={(e) =>
                        setEditGoalDays(Math.max(1, Number(e.target.value) || 30))
                      }
                      className="rf-input px-3 py-2 text-[14px]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[13px] font-semibold text-muted">
                    অ্যাকাউন্টের ধরন
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditRole("member")}
                      className={`min-h-10 rounded-xl border py-2 text-[13px] font-semibold transition-colors ${
                        editRole === "member"
                          ? "border-accent-line bg-accent-soft text-accent"
                          : "border-border bg-surface text-muted"
                      }`}
                    >
                      সাধারণ সদস্য
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditRole("admin")}
                      className={`inline-flex min-h-10 items-center justify-center gap-1 rounded-xl border py-2 text-[13px] font-semibold transition-colors ${
                        editRole === "admin"
                          ? "border-warning/50 bg-warning-bg text-warning"
                          : "border-border bg-surface text-muted"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      অ্যাডমিন
                    </button>
                  </div>
                  {editRole === "admin" && (
                    <p className="mt-1 text-[12px] text-warning">
                      অ্যাডমিন হিসেবে নির্ধারণ করলে এই একাউন্টটি সদস্যের নামাজ তালিকা থেকে সরে সরাসরি অ্যাডমিন প্যানেলে যাবে।
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="button button-primary w-full"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  )}
                  {saving ? "সংরক্ষণ হচ্ছে..." : "পরিবর্তন সংরক্ষণ করুন"}
                </button>
              </form>

              {feedback && (
                <p
                  role={feedback.type === "ok" ? "status" : "alert"}
                  className={`notice text-[13px] font-medium ${
                    feedback.type === "ok" ? "notice-success" : "notice-error"
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              {/* Delete Member Account */}
              <div className="rounded-2xl border border-danger/35 bg-danger-bg p-4">
                <p className="text-sm font-semibold text-danger">
                  অ্যাকাউন্ট মুছে ফেলুন (সতর্কতা)
                </p>
                <p className="mt-1 text-[13px] text-danger">
                  এতে এই সদস্যের অ্যাকাউন্ট ও সমস্ত নামাজের হিসাব স্থায়ীভাবে মুছে
                  যাবে।
                </p>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="button button-danger mt-3"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    সদস্য মুছুন
                  </button>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDeleteUser()}
                      className="button bg-danger text-white hover:opacity-90 disabled:opacity-60"
                    >
                      {deleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {deleting ? "মুছে ফেলা হচ্ছে..." : "হ্যাঁ, স্থায়ীভাবে মুছুন"}
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                      className="button button-secondary"
                    >
                      বাতিল
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === "notify" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setNotifStatus(null);
                if (!notifTitle.trim() || !notifMessage.trim()) {
                  setNotifStatus({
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
                      recipientId: user.id,
                      kind: notifKind,
                      title: notifTitle.trim(),
                      message: notifMessage.trim(),
                    }),
                  });
                  const json = (await res.json().catch(() => null)) as {
                    error?: string;
                  } | null;
                  if (!res.ok) {
                    throw new Error(json?.error ?? "পাঠানো যায়নি।");
                  }
                  setNotifTitle("");
                  setNotifMessage("");
                  setNotifStatus({
                    type: "ok",
                    text: `${user.full_name}-এর কাছে নোটিফিকেশন পাঠানো হয়েছে।`,
                  });
                } catch (err) {
                  setNotifStatus({
                    type: "err",
                    text:
                      err instanceof Error
                        ? err.message
                        : "নোটিফিকেশন পাঠানো যায়নি।",
                  });
                } finally {
                  setSendingNotif(false);
                }
              }}
              className="space-y-4 rounded-2xl border border-border bg-surface-2 p-4"
            >
              <div className="flex items-center gap-2 text-sm font-semibold text-text">
                <BellPlus className="h-4 w-4 text-accent" aria-hidden="true" />
                {user.full_name}-কে ব্যক্তিগত নোটিফিকেশন পাঠান (ওয়ান-ওয়ে)
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-semibold text-text">
                  ধরন
                </label>
                <select
                  value={notifKind}
                  onChange={(e) =>
                    setNotifKind(e.target.value as NotificationKind)
                  }
                  className="rf-input px-3 py-2 text-[14px]"
                >
                  <option value="reminder">রিমাইন্ডার</option>
                  <option value="info">সাধারণ ঘোষণা</option>
                  <option value="campaign">ক্যাম্পেইন</option>
                  <option value="urgent">জরুরি বিজ্ঞপ্তি</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-semibold text-text">
                  শিরোনাম
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="যেমন: ফজরের জামাতে নিয়মিত থাকার অনুরোধ"
                  className="rf-input px-3 py-2 text-[14px]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[13px] font-semibold text-text">
                  বার্তা
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder="সদস্যের উদ্দেশ্যে সংক্ষিপ্ত ও আন্তরিক বার্তা লিখুন..."
                  className="rf-input px-3 py-2 text-[14px]"
                />
              </div>

              {notifStatus && (
                <p
                  role={notifStatus.type === "ok" ? "status" : "alert"}
                  className={`notice text-[13px] font-medium ${
                    notifStatus.type === "ok" ? "notice-success" : "notice-error"
                  }`}
                >
                  {notifStatus.text}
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
          )}
        </div>
    </DialogShell>
  );
}
