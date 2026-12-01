"use client";

import { FormEvent, useEffect, useState } from "react";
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
  X,
} from "lucide-react";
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

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-detail-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="mb-card flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:max-h-[86vh] sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#ebe6da] p-4 sm:p-5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="admin-detail-title"
                className="truncate text-lg font-bold text-[#1a241d]"
              >
                {user.full_name}
              </h3>
              <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-semibold text-[#0e5b3a]">
                {user.gender === "female" ? "মহিলা" : "পুরুষ"}
              </span>
              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-[#667068]">
                {user.authProvider === "google" ? "গুগল" : "ইমেইল"}
              </span>
            </div>
            {user.email && (
              <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-[#667068]">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                {user.email}
              </p>
            )}
            <p className="mt-1 text-[11px] text-[#667068]">
              যোগদান: {formatShortIsoDate(user.joined_at)} · সর্বশেষ লগইন:{" "}
              {formatShortIsoDate(user.lastSignInAt)}
            </p>
          </div>

          <button
            type="button"
            aria-label="বন্ধ করুন"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#667068] hover:bg-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="flex gap-1.5 border-b border-[#ebe6da] bg-[#faf8f3] px-4 py-2 sm:px-5">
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
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                tab === t.id
                  ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                  : "border-[#e8e3d7] bg-white text-[#667068] hover:border-[#0e5b3a]/40"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {tab === "overview" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 text-center sm:grid-cols-4">
                <div className="rounded-xl bg-[#faf8f3] p-2.5">
                  <p className="text-base font-bold text-[#0e5b3a]">
                    {toBanglaNumber(user.monthTotalPoints ?? 0)}
                  </p>
                  <p className="text-[11px] text-[#667068]">মোট মাসিক পয়েন্ট</p>
                </div>
                <div className="rounded-xl bg-[#faf8f3] p-2.5">
                  <p className="text-base font-bold text-[#0e5b3a]">
                    {toBanglaNumber(user.monthAveragePoints ?? 0)}/
                    {toBanglaNumber(MAX_DAILY_POINTS)}
                  </p>
                  <p className="text-[11px] text-[#667068]">
                    দৈনিক গড় ({toBanglaNumber(user.monthAverageScore)}%)
                  </p>
                </div>
                <div className="rounded-xl bg-[#faf8f3] p-2.5">
                  <p className="text-base font-bold text-[#1a241d]">
                    {toBanglaNumber(user.currentFajrStreak)} দিন
                  </p>
                  <p className="text-[11px] text-[#667068]">
                    স্ট্রিক (সর্বোচ্চ {toBanglaNumber(user.bestFajrStreak)})
                  </p>
                </div>
                <div className="rounded-xl bg-[#faf8f3] p-2.5">
                  <p className="text-base font-bold text-[#1a241d]">
                    {toBanglaNumber(user.monthFullDays)} দিন
                  </p>
                  <p className="text-[11px] text-[#667068]">
                    ৫/৫ পূর্ণ (জামাত {toBanglaNumber(user.monthJamatCount)})
                  </p>
                </div>
              </div>

              {user.monthExtraCounts && (
                <div className="grid grid-cols-4 gap-2 text-center">
                  {EXTRA_AMAL_METADATA.map((item) => (
                    <div
                      key={item.key}
                      className="rounded-xl border border-[#ebe6da] bg-[#faf8f3] p-2"
                    >
                      <p className="text-sm font-bold text-[#0e5b3a]">
                        {toBanglaNumber(user.monthExtraCounts[item.key])} দিন
                      </p>
                      <p className="mt-0.5 truncate text-[10px] text-[#667068]">
                        {item.labelBn}
                      </p>
                    </div>
                  ))}
                  <div className="rounded-xl border border-[#ebe6da] bg-[#faf8f3] p-2">
                    <p className="text-sm font-bold text-[#0e5b3a]">
                      {toBanglaNumber(user.monthWitrCount ?? 0)} দিন
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-[#667068]">
                      বিতর
                    </p>
                  </div>
                </div>
              )}

              {user.todayNote?.trim() && (
                <div className="rounded-xl border border-[#d8ebdf] bg-[#e7f3ec]/60 p-3">
                  <p className="text-[11px] font-bold text-[#0e5b3a]">
                    আজকের নোট:
                  </p>
                  <p className="mt-1 text-xs text-[#1a241d]">{user.todayNote}</p>
                </div>
              )}

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#1a241d]">
                  এই মাসের ওয়াক্তভিত্তিক হিসাব
                </p>
                {PRAYER_METADATA.map((meta) => {
                  const count = user.waqtCompletedCounts[meta.key];
                  const jamat = user.waqtJamatCounts[meta.key];
                  const todaySt = user.todayStatuses[meta.key];
                  return (
                    <div
                      key={meta.key}
                      className="flex flex-col items-start gap-1 rounded-xl border border-[#ebe6da] px-3 py-2 text-xs sm:flex-row sm:items-center sm:justify-between"
                    >
                      <span className="font-bold text-[#1a241d]">
                        {meta.labelBn}
                      </span>
                      <div className="flex flex-wrap items-center gap-2 text-[#667068] sm:gap-3">
                        <span>
                          আদায়: {toBanglaNumber(count)} দিন (জামাত{" "}
                          {toBanglaNumber(jamat)})
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRAYER_STATUS_LABELS[todaySt].pillClass}`}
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
                <div className="rounded-2xl border border-dashed border-[#e8e3d7] bg-[#faf8f3] p-6 text-center text-xs text-[#667068]">
                  এই মাসে এখনো কোনো দৈনিক হিসাব পাওয়া যায়নি।
                </div>
              ) : (
                user.recentLogs.map((day) => {
                  const header = formatBanglaDateHeader(day.date);
                  return (
                    <div
                      key={day.date}
                      className="rounded-2xl border border-[#ebe6da] bg-[#faf8f3]/80 p-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-[#1a241d]">
                          <CalendarDays className="h-3.5 w-3.5 text-[#0e5b3a]" />
                          {header.dateBn} ({header.weekdayBn})
                        </span>
                        <span className="rounded-full bg-[#e7f3ec] px-2.5 py-0.5 text-[11px] font-bold text-[#0e5b3a]">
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
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                done
                                  ? PRAYER_STATUS_LABELS[st].pillClass
                                  : "border-stone-200 bg-white text-stone-400"
                              }`}
                            >
                              {meta.labelBn}
                            </span>
                          );
                        })}
                        {day.extras.quran_recitation && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            কুরআন ✓
                          </span>
                        )}
                        {day.extras.hadith_reading && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            হাদীস ✓
                          </span>
                        )}
                        {day.extras.nafl_prayer && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                            নফল ✓
                          </span>
                        )}
                        {day.witrDone && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800">
                            বিতর ✓
                          </span>
                        )}
                      </div>

                      {day.note.trim() && (
                        <p className="mt-2 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-[#667068]">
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
                className="space-y-3.5 rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-4"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-[#1a241d]">
                  <UserCog className="h-4 w-4 text-[#0e5b3a]" />
                  সদস্যের প্রোফাইল ও ভূমিকা সম্পাদনা
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#667068]">
                    পূর্ণ নাম
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    maxLength={80}
                    className="w-full rounded-xl border border-[#e8e3d7] bg-white px-3 py-2 text-xs text-[#1a241d] outline-none focus:border-[#0e5b3a]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#667068]">
                      লিঙ্গ
                    </label>
                    <select
                      value={editGender}
                      onChange={(e) => setEditGender(e.target.value as Gender)}
                      className="w-full rounded-xl border border-[#e8e3d7] bg-white px-3 py-2 text-xs text-[#1a241d] outline-none focus:border-[#0e5b3a]"
                    >
                      <option value="male">পুরুষ</option>
                      <option value="female">মহিলা</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-[#667068]">
                      ফজর লক্ষ্য (দিন)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={editGoalDays}
                      onChange={(e) =>
                        setEditGoalDays(Math.max(1, Number(e.target.value) || 40))
                      }
                      className="w-full rounded-xl border border-[#e8e3d7] bg-white px-3 py-2 text-xs text-[#1a241d] outline-none focus:border-[#0e5b3a]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[#667068]">
                    অ্যাকাউন্টের ধরন
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEditRole("member")}
                      className={`rounded-xl border py-2 text-xs font-semibold ${
                        editRole === "member"
                          ? "border-[#0e5b3a] bg-[#e7f3ec] text-[#0e5b3a]"
                          : "border-[#e8e3d7] bg-white text-[#667068]"
                      }`}
                    >
                      সাধারণ সদস্য
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditRole("admin")}
                      className={`inline-flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-semibold ${
                        editRole === "admin"
                          ? "border-amber-400 bg-amber-50 text-amber-800"
                          : "border-[#e8e3d7] bg-white text-[#667068]"
                      }`}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" />
                      অ্যাডমিন
                    </button>
                  </div>
                  {editRole === "admin" && (
                    <p className="mt-1 text-[10px] text-amber-700">
                      অ্যাডমিন হিসেবে নির্ধারণ করলে এই একাউন্টটি সদস্যের নামাজ তালিকা থেকে সরে সরাসরি অ্যাডমিন প্যানেলে যাবে।
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0e5b3a] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e] disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {saving ? "সংরক্ষণ হচ্ছে..." : "পরিবর্তন সংরক্ষণ করুন"}
                </button>
              </form>

              {feedback && (
                <p
                  className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                    feedback.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {feedback.text}
                </p>
              )}

              {/* Delete Member Account */}
              <div className="rounded-2xl border border-red-200 bg-red-50/70 p-4">
                <p className="text-xs font-bold text-red-800">
                  অ্যাকাউন্ট মুছে ফেলুন (সতর্কতা)
                </p>
                <p className="mt-1 text-[11px] text-red-700">
                  এতে এই সদস্যের অ্যাকাউন্ট ও সমস্ত নামাজের হিসাব স্থায়ীভাবে মুছে
                  যাবে।
                </p>

                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    সদস্য মুছুন
                  </button>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => void handleDeleteUser()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                    >
                      {deleting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      {deleting ? "মুছে ফেলা হচ্ছে..." : "হ্যাঁ, স্থায়ীভাবে মুছুন"}
                    </button>
                    <button
                      type="button"
                      disabled={deleting}
                      onClick={() => setConfirmDelete(false)}
                      className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-[#667068]"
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
              className="space-y-4 rounded-2xl border border-[#e8e3d7] bg-white p-4"
            >
              <div className="flex items-center gap-2 text-xs font-bold text-[#1a241d]">
                <BellPlus className="h-4 w-4 text-[#0e5b3a]" />
                {user.full_name}-কে ব্যক্তিগত নোটিফিকেশন পাঠান (ওয়ান-ওয়ে)
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1a241d]">
                  ধরন
                </label>
                <select
                  value={notifKind}
                  onChange={(e) =>
                    setNotifKind(e.target.value as NotificationKind)
                  }
                  className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs outline-none focus:border-[#0e5b3a]"
                >
                  <option value="reminder">রিমাইন্ডার</option>
                  <option value="info">সাধারণ ঘোষণা</option>
                  <option value="campaign">ক্যাম্পেইন</option>
                  <option value="urgent">জরুরি বিজ্ঞপ্তি</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1a241d]">
                  শিরোনাম
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="যেমন: ফজরের জামাতে নিয়মিত থাকার অনুরোধ"
                  className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs outline-none focus:border-[#0e5b3a]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#1a241d]">
                  বার্তা
                </label>
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder="সদস্যের উদ্দেশ্যে সংক্ষিপ্ত ও আন্তরিক বার্তা লিখুন..."
                  className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs outline-none focus:border-[#0e5b3a]"
                />
              </div>

              {notifStatus && (
                <p
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    notifStatus.type === "ok"
                      ? "bg-[#e7f3ec] text-[#0e5b3a]"
                      : "bg-red-50 text-red-700"
                  }`}
                >
                  {notifStatus.text}
                </p>
              )}

              <button
                type="submit"
                disabled={sendingNotif}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0e5b3a] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0b492e] disabled:opacity-60"
              >
                {sendingNotif ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {sendingNotif ? "পাঠানো হচ্ছে..." : "নোটিফিকেশন পাঠান"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
