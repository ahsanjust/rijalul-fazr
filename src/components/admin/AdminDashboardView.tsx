"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Home,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Sunrise,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { invalidatePrefix } from "@/lib/clientCache";
import { AtmosphericHeader } from "@/components/AtmosphericHeader";
import { AdminCampaignAndNotifications } from "@/components/admin/AdminCampaignAndNotifications";
import {
  formatBanglaDateHeader,
  formatBanglaMonthYear,
  getAllowedMonthRange,
  getWaqtMaxPoints,
  isPrayerDone,
  shiftMonthString,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  AdminOverviewResponse,
  AdminUserStat,
  EXTRA_AMAL_METADATA,
  MAX_DAILY_POINTS,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
} from "@/types/amal";
import { AdminUserDetailModal } from "@/components/admin/AdminUserDetailModal";

type FilterMode =
  | "all"
  | "active_today"
  | "inactive_today"
  | "fajr_done"
  | "fajr_pending"
  | "male"
  | "female";
type SortMode = "total" | "average" | "streak" | "today" | "recent";

export function AdminDashboardView() {
  const router = useRouter();
  const [month, setMonth] = useState("");
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [sortBy, setSortBy] = useState<SortMode>("total");
  const [selectedUser, setSelectedUser] = useState<AdminUserStat | null>(null);

  const loadStats = useCallback(async (targetMonth: string, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const query = targetMonth ? `?month=${targetMonth}` : "";
      const res = await fetch(`/api/admin/stats${query}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(err?.error ?? "ডাটা লোড করা যায়নি।");
      }
      const json = (await res.json()) as AdminOverviewResponse;
      setData(json);
      if (!targetMonth) setMonth(json.month);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "ডাটা লোড করা যায়নি।"
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function initLoad() {
      try {
        const query = month ? `?month=${month}` : "";
        const res = await fetch(`/api/admin/stats${query}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(err?.error ?? "ডাটা লোড করা যায়নি।");
        }
        const json = (await res.json()) as AdminOverviewResponse;
        if (!active) return;
        setData(json);
        if (!month) setMonth(json.month);
        setErrorMsg(null);
      } catch (err) {
        if (active) {
          setErrorMsg(
            err instanceof Error ? err.message : "ডাটা লোড করা যায়নি।"
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void initLoad();
    return () => {
      active = false;
    };
  }, [month]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      if (supabase) await supabase.auth.signOut();
      invalidatePrefix("");
    } finally {
      router.push("/login");
      router.refresh();
    }
  }

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();

    return data.users
      .filter((u) => {
        if (q) {
          const matchName = u.full_name.toLowerCase().includes(q);
          const matchEmail = (u.email ?? "").toLowerCase().includes(q);
          if (!matchName && !matchEmail) return false;
        }
        if (filter === "active_today") return u.todayPoints > 0;
        if (filter === "inactive_today") return u.todayPoints === 0;
        if (filter === "fajr_done") return isPrayerDone(u.todayStatuses.fajr);
        if (filter === "fajr_pending") {
          return !isPrayerDone(u.todayStatuses.fajr);
        }
        if (filter === "male") return u.gender === "male";
        if (filter === "female") return u.gender === "female";
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "average") {
          return b.monthAveragePoints - a.monthAveragePoints;
        }
        if (sortBy === "streak") return b.currentFajrStreak - a.currentFajrStreak;
        if (sortBy === "today") return b.todayPoints - a.todayPoints;
        if (sortBy === "recent") {
          return (b.lastLogDate ?? "").localeCompare(a.lastLogDate ?? "");
        }
        return (b.monthTotalPoints ?? 0) - (a.monthTotalPoints ?? 0);
      });
  }, [data, search, filter, sortBy]);

  function handleExportCsv() {
    if (!data || filteredUsers.length === 0) return;
    const headers = [
      "Name",
      "Email",
      "AuthProvider",
      "Gender",
      "JoinedAt",
      "LastSignIn",
      "LastLogDate",
      "GoalDays",
      "TodayCompletedWaqts",
      "TodayPoints45",
      "TodayScorePct",
      "MonthTotalPoints",
      "MonthAvgPoints45",
      "MonthAvgScorePct",
      "MonthLoggedDays",
      "MonthFullDays",
      "QuranDays",
      "HadithDays",
      "NaflDays",
      "WitrDays",
      "CurrentFajrStreak",
      "BestFajrStreak",
      "MonthJamatCount",
    ];
    const rows = filteredUsers.map((u) => [
      `"${u.full_name.replace(/"/g, '""')}"`,
      `"${(u.email ?? "").replace(/"/g, '""')}"`,
      u.authProvider ?? "email",
      u.gender,
      u.joined_at ? u.joined_at.slice(0, 10) : "",
      u.lastSignInAt ? u.lastSignInAt.slice(0, 10) : "",
      u.lastLogDate ?? "",
      u.fajr_goal_days,
      u.todayCompletedCount,
      u.todayPoints,
      u.todayScore,
      u.monthTotalPoints ?? 0,
      u.monthAveragePoints,
      u.monthAverageScore,
      u.monthLoggedDays,
      u.monthFullDays,
      u.monthExtraCounts?.quran_recitation ?? 0,
      u.monthExtraCounts?.hadith_reading ?? 0,
      u.monthExtraCounts?.nafl_prayer ?? 0,
      u.monthWitrCount ?? 0,
      u.currentFajrStreak,
      u.bestFajrStreak,
      u.monthJamatCount,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rijalul-fazr-users-${data.month}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="min-h-screen bg-[#f5f3ec] pb-12 sm:pb-16">
      {/* Dedicated Atmospheric Admin Header (No Member Salah Tracker Links) */}
      <AtmosphericHeader
        as="header"
        imageSrc="/images/ikss/just-campus.jpg"
        imageAlt="যবিপ্রবি ক্যাম্পাস"
        priority
        className="rounded-b-[2rem] px-4 pt-5 pb-7 sm:px-5 sm:pt-6 sm:pb-8"
      >
        <div className="mx-auto max-w-4xl lg:max-w-5xl">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/12 py-1 pr-3 pl-1.5 text-xs font-semibold text-white backdrop-blur-md">
                <Image
                  src="/images/ikss/ikss-logo.jpg"
                  alt="JUST IKSS"
                  width={22}
                  height={22}
                  className="h-5 w-5 rounded-full bg-white object-contain p-0.5"
                />
                <ShieldCheck className="h-3.5 w-3.5 text-amber-200" />
                অ্যাডমিন কনসোল · JUST IKSS
              </span>
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/22"
              >
                <Home className="h-3.5 w-3.5" />
                মূল পাতা
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void loadStats(month, true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/22 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
                />
                রিফ্রেশ
              </button>

              {data && data.users.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/22"
                >
                  <Download className="h-3.5 w-3.5" />
                  রিপোর্ট ডাউনলোড
                </button>
              )}

              <div className="flex items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2 py-1 backdrop-blur-md">
                {(() => {
                  const currentMonth = data?.todayStr
                    ? data.todayStr.slice(0, 7)
                    : "";
                  const { minMonth, maxMonth } = currentMonth
                    ? getAllowedMonthRange(currentMonth)
                    : { minMonth: "", maxMonth: "" };
                  const canPrev = Boolean(month && minMonth && month > minMonth);
                  const canNext = Boolean(month && maxMonth && month < maxMonth);

                  return (
                    <>
                      <button
                        type="button"
                        aria-label="আগের মাস"
                        disabled={!canPrev}
                        onClick={() =>
                          canPrev && setMonth((p) => shiftMonthString(p, -1))
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="min-w-[92px] text-center text-xs font-semibold">
                        {month ? formatBanglaMonthYear(month) : "..."}
                      </span>
                      <button
                        type="button"
                        aria-label="পরের মাস"
                        disabled={!canNext}
                        onClick={() =>
                          canNext && setMonth((p) => shiftMonthString(p, 1))
                        }
                        className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </>
                  );
                })()}
              </div>

              <button
                type="button"
                disabled={loggingOut}
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-300/40 bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-500/35 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                {loggingOut ? "বের হচ্ছে..." : "লগআউট"}
              </button>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-semibold tracking-wide text-amber-200/95">
              JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)
            </p>
            <h1 className="mt-1 text-xl font-bold sm:text-2xl md:text-3xl">
              রিজালুল-ফজর · সদস্য ও ডাটা ম্যানেজমেন্ট
            </h1>
            <p className="mt-1 text-xs text-emerald-100/90">
              সকল অংশগ্রহণকারীর পূর্ণ তথ্য, দৈনিক হিসাব, পয়েন্ট পরিসংখ্যান ও
              অ্যাকাউন্ট নিয়ন্ত্রণ
            </p>
          </div>
        </div>
      </AtmosphericHeader>

      <main className="mx-auto -mt-4 max-w-4xl space-y-4 px-3 sm:space-y-5 sm:px-4 lg:max-w-5xl">
        {errorMsg && (
          <div className="mb-card border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
            {errorMsg}
          </div>
        )}

        {loading || !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="mb-card h-28 animate-pulse bg-white/70 p-4"
              />
            ))}
          </div>
        ) : (
          <>
            {/* 4 Overview Stat Cards */}
            <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-3.5">
              <div className="mb-card p-3.5 sm:p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
                  <Users className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
                  {toBanglaNumber(data.totalUsers)} জন
                </p>
                <p className="mt-0.5 text-xs text-[#667068]">
                  পুরুষ {toBanglaNumber(data.maleCount)} · মহিলা{" "}
                  {toBanglaNumber(data.femaleCount)}
                </p>
              </div>

              <div className="mb-card p-3.5 sm:p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-[#c59b27]">
                  <Sunrise className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
                  {toBanglaNumber(data.fajrDoneTodayCount)} জন
                </p>
                <p className="mt-0.5 text-xs text-[#667068]">
                  আজ ফজর আদায় · সক্রিয় {toBanglaNumber(data.activeTodayCount)}
                </p>
              </div>

              <div className="mb-card p-3.5 sm:p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Target className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
                  {toBanglaNumber(data.averageMonthPoints ?? 0)}/
                  {toBanglaNumber(MAX_DAILY_POINTS)}
                </p>
                <p className="mt-0.5 text-xs text-[#667068]">
                  সবার মাসিক গড় পয়েন্ট ({toBanglaNumber(data.averageMonthScore)}%)
                </p>
              </div>

              <div className="mb-card p-3.5 sm:p-4">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
                  <Trophy className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xl font-bold text-[#1a241d] sm:text-2xl">
                  {toBanglaNumber(data.totalMonthFullDays)} দিন
                </p>
                <p className="mt-0.5 text-xs text-[#667068]">
                  মোট ৫/৫ পূর্ণ দিন
                </p>
              </div>
            </section>

            {/* Admin Campaign Control & One-Way Notification Center */}
            <AdminCampaignAndNotifications
              todayStr={data.todayStr}
              users={data.users}
              onCampaignSaved={() => void loadStats(month, true)}
            />

            {/* Org-wide 5 Waqt + Extra Breakdown */}
            <section className="mb-card p-4 sm:p-5">
              <div>
                <h2 className="text-base font-bold text-[#1a241d]">
                  সামগ্রিক ওয়াক্ত ও আমলের পরিসংখ্যান
                </h2>
                <p className="text-xs text-[#667068]">
                  চলতি মাসে সকল সদস্যের সম্মিলিত আদায় ও জামাত হার
                </p>
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {data.orgWaqtStats.map((w) => (
                  <div
                    key={w.key}
                    className="rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-3"
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-[#1a241d]">
                      <span>{w.labelBn}</span>
                      <span className="text-[#0e5b3a]">
                        {toBanglaNumber(w.completionPercent)}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ebe6da]">
                      <div
                        className="h-full rounded-full bg-[#0e5b3a]"
                        style={{
                          width: `${Math.min(100, w.completionPercent)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-[11px] text-[#667068]">
                      জামাতে {toBanglaNumber(w.jamatPercent)}%
                    </p>
                  </div>
                ))}
              </div>

              {data.orgExtraStats && data.orgExtraStats.length > 0 && (
                <div className="mt-4 border-t border-[#ebe6da] pt-4">
                  <p className="text-xs font-bold text-[#1a241d]">
                    অন্যান্য আমলের মাসিক হার (কুরআন, হাদীস ও নফল)
                  </p>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                    {data.orgExtraStats.map((ex) => (
                      <div
                        key={ex.key}
                        className="rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-3"
                      >
                        <div className="flex items-center justify-between text-xs font-bold text-[#1a241d]">
                          <span>{ex.labelBn}</span>
                          <span className="text-[#0e5b3a]">
                            {toBanglaNumber(ex.percent)}%
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#ebe6da]">
                          <div
                            className="h-full rounded-full bg-[#0e5b3a]"
                            style={{
                              width: `${Math.min(100, ex.percent)}%`,
                            }}
                          />
                        </div>
                        <p className="mt-1.5 text-[11px] text-[#667068]">
                          {toBanglaNumber(ex.completedDays)} দিন আদায়
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Full Member Directory & Search/Filters */}
            <section className="mb-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#1a241d]">
                    সদস্যদের পূর্ণ তালিকা ({toBanglaNumber(filteredUsers.length)})
                  </h2>
                  <p className="text-xs text-[#667068]">
                    যেকোনো সদস্যে ক্লিক করলে পূর্ণ তথ্য, প্রতিদিনের হিসাব ও এডিট অপশন খুলবে
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 flex-1 sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#667068]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="নাম বা ইমেইল দিয়ে খুঁজুন..."
                      className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0e5b3a] focus:bg-white"
                    />
                  </div>

                  <select
                    aria-label="সাজানোর নিয়ম"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortMode)}
                    className="rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#1a241d] outline-none focus:border-[#0e5b3a]"
                  >
                    <option value="total">মোট পয়েন্ট</option>
                    <option value="average">মাসিক গড়</option>
                    <option value="streak">ফজর স্ট্রিক</option>
                    <option value="today">আজকের পয়েন্ট</option>
                    <option value="recent">সর্বশেষ সক্রিয়</option>
                  </select>
                </div>
              </div>

              {/* Filter Chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: "সবাই" },
                    { id: "active_today", label: "আজ সক্রিয়" },
                    { id: "inactive_today", label: "আজ নিষ্ক্রিয়" },
                    { id: "fajr_done", label: "আজ ফজর করেছে" },
                    { id: "fajr_pending", label: "আজ ফজর বাকি" },
                    { id: "male", label: "পুরুষ" },
                    { id: "female", label: "মহিলা" },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilter(chip.id)}
                    className={`min-h-[34px] rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                      filter === chip.id
                        ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                        : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068] hover:border-[#0e5b3a]/40"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Users List */}
              {filteredUsers.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-[#e8e3d7] bg-[#faf8f3] p-8 text-center text-sm text-[#667068]">
                  কোনো সদস্য পাওয়া যায়নি।
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {filteredUsers.map((u) => {
                    const lastActiveBn = u.lastLogDate
                      ? formatBanglaDateHeader(u.lastLogDate).dateBn
                      : "নেই";
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="flex w-full flex-col gap-3 rounded-2xl border border-[#ebe6da] bg-[#faf8f3]/70 p-3.5 text-left transition-colors hover:border-[#0e5b3a]/40 hover:bg-white sm:p-4 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-bold text-[#1a241d]">
                              {u.full_name}
                            </span>
                            <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-semibold text-[#0e5b3a]">
                              {u.gender === "female" ? "মহিলা" : "পুরুষ"}
                            </span>
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-[#667068]">
                              {u.authProvider === "google" ? "গুগল" : "ইমেইল"}
                            </span>
                          </div>

                          {u.email && (
                            <p className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-[#667068]">
                              <Mail className="h-3 w-3 shrink-0" />
                              {u.email}
                            </p>
                          )}

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#667068]">
                            <span>
                              মাসিক মোট:{" "}
                              <strong className="text-[#1a241d]">
                                {toBanglaNumber(u.monthTotalPoints ?? 0)} পয়েন্ট
                              </strong>
                            </span>
                            <span>
                              গড়:{" "}
                              <strong className="text-[#1a241d]">
                                {toBanglaNumber(u.monthAveragePoints ?? 0)}/৪৫
                              </strong>
                            </span>
                            <span className="inline-flex items-center gap-0.5">
                              <Flame className="h-3 w-3 text-orange-500" />
                              ফজর {toBanglaNumber(u.currentFajrStreak)} দিন
                            </span>
                            <span>সর্বশেষ হিসাব: {lastActiveBn}</span>
                          </div>
                        </div>

                        {/* Premium 5-Waqt Points Matrix & Extra Amals */}
                        <div className="w-full shrink-0 rounded-2xl border border-[#ebe6da] bg-white p-2.5 shadow-xs lg:w-[360px]">
                          <div className="flex items-center justify-between gap-2 px-0.5">
                            <span className="text-[10px] font-semibold text-[#667068]">
                              আজকের নামাজ ও আমল
                            </span>
                            <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-bold text-[#0e5b3a]">
                              {toBanglaNumber(u.todayPoints ?? 0)}/
                              {toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট (
                              {toBanglaNumber(u.todayScore ?? 0)}%)
                            </span>
                          </div>

                          <div className="mt-2 grid grid-cols-5 gap-1">
                            {PRAYER_METADATA.map((meta) => {
                              const st = u.todayStatuses[meta.key];
                              const done = isPrayerDone(st);
                              const maxPts = getWaqtMaxPoints(meta.key);
                              const pts = u.todayWaqtPoints?.[meta.key] ?? 0;
                              const tileStyle = done
                                ? PRAYER_STATUS_LABELS[st].pillClass
                                : "border-[#ebe6da] bg-[#faf8f3] text-[#667068]";

                              return (
                                <div
                                  key={meta.key}
                                  title={`${meta.labelBn}: ${PRAYER_STATUS_LABELS[st].labelBn} (${toBanglaNumber(pts)}/${toBanglaNumber(maxPts)} পয়েন্ট)`}
                                  className={`flex flex-col items-center justify-center rounded-xl border px-1 py-1.5 text-center ${tileStyle}`}
                                >
                                  <span className="text-[10px] font-semibold leading-tight">
                                    {meta.labelBn}
                                  </span>
                                  <span className="mt-0.5 text-[11px] font-bold leading-none">
                                    {toBanglaNumber(pts)}/
                                    {toBanglaNumber(maxPts)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-[#ebe6da]/70 pt-1.5">
                            <div className="flex flex-wrap items-center gap-1">
                              {EXTRA_AMAL_METADATA.map((ex) => {
                                const exDone = Boolean(u.todayExtras?.[ex.key]);
                                const shortLabel = ex.labelBn.split(" ")[0];
                                return (
                                  <span
                                    key={ex.key}
                                    className={`rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${
                                      exDone
                                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                        : "border-stone-200 bg-stone-100 text-stone-500"
                                    }`}
                                  >
                                    {shortLabel}{" "}
                                    {exDone
                                      ? `+${toBanglaNumber(ex.points)}`
                                      : "—"}
                                  </span>
                                );
                              })}
                            </div>
                            {u.todayWitrDone && (
                              <span className="rounded-full border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[9px] font-semibold text-sky-800">
                                বিতর ✓
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {selectedUser && (
        <AdminUserDetailModal
          key={selectedUser.id}
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onUserUpdated={(updated) => {
            if (updated.role === "admin") {
              setSelectedUser(null);
              void loadStats(month, true);
              return;
            }
            setSelectedUser(updated);
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    users: prev.users.map((u) =>
                      u.id === updated.id ? updated : u
                    ),
                  }
                : prev
            );
          }}
          onUserDeleted={(deletedId) => {
            setSelectedUser(null);
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    totalUsers: Math.max(0, prev.totalUsers - 1),
                    users: prev.users.filter((u) => u.id !== deletedId),
                  }
                : prev
            );
          }}
        />
      )}
    </div>
  );
}
