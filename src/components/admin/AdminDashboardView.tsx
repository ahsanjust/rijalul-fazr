"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Flame,
  Home,
  LogOut,
  Mail,
  RefreshCw,
  Search,
  Sunrise,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { invalidatePrefix } from "@/lib/clientCache";
import { clearOfflineDailySnapshots } from "@/lib/offlineSnapshot";
import { PageHeader } from "@/components/ui";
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
import {
  buildAdminPdfReportHtml,
  getSavedReportLanguage,
  printReportHtml,
  saveReportLanguage,
  type ReportLanguage,
} from "@/lib/pdfReport";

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
  const [reportLang, setReportLang] = useState<ReportLanguage>(() =>
    getSavedReportLanguage()
  );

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
      clearOfflineDailySnapshots();
    } finally {
      // Best-effort: drop cached authenticated HTML so this device cannot
      // cold-launch the previous admin's dashboard offline.
      try {
        navigator.serviceWorker?.controller?.postMessage({
          type: "CLEAR_USER_CACHE",
        });
      } catch {
        // Messaging the service worker must never block logout.
      }
      try {
        await window.caches?.delete("rf-pages-v1");
      } catch {
        // Cache storage is unavailable in some browsers.
      }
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

  function handleChangeReportLang(nextLang: ReportLanguage) {
    setReportLang(nextLang);
    saveReportLanguage(nextLang);
  }

  function handleExportPdf() {
    if (!data || filteredUsers.length === 0) return;
    const html = buildAdminPdfReportHtml({
      data,
      users: filteredUsers,
      lang: reportLang,
    });
    printReportHtml(html, `rijalul-fazr-admin-${data.month}-${reportLang}`);
  }

  return (
    <div className="relative min-h-screen bg-canvas pb-12 sm:pb-16">
      <div className="app-ambient" aria-hidden="true" />
      <div className="relative z-[1]">
      <header className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <PageHeader eyebrow="JUST IKSS" title="অ্যাডমিন ড্যাশবোর্ড" description="সদস্য, ক্যাম্পেইন ও নোটিফিকেশন ব্যবস্থাপনা" />
          <div className="flex flex-wrap items-center gap-2.5 pb-5" aria-label="অ্যাডমিন নিয়ন্ত্রণ">
            <Link href="/" className="button button-secondary">
              <Home className="h-4 w-4" aria-hidden="true" />
              মূল পাতা
            </Link>
            <button type="button" disabled={refreshing} onClick={() => void loadStats(month, true)} className="button button-secondary">
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />রিফ্রেশ
            </button>
            {data && data.users.length > 0 && (
              <>
                <button type="button" onClick={handleExportCsv} className="button button-secondary">
                  <Download className="h-4 w-4" aria-hidden="true" />CSV ডাউনলোড
                </button>
                <div className="inline-flex items-center rounded-lg border border-border bg-surface p-0.5" role="group" aria-label="রিপোর্টের ভাষা">
                  <button
                    type="button"
                    aria-pressed={reportLang === "bn"}
                    onClick={() => handleChangeReportLang("bn")}
                    className={`min-h-9 rounded-md px-2.5 text-xs font-semibold transition-colors ${reportLang === "bn" ? "bg-accent text-white" : "text-muted hover:text-text"}`}
                  >
                    বাংলা
                  </button>
                  <button
                    type="button"
                    aria-pressed={reportLang === "en"}
                    onClick={() => handleChangeReportLang("en")}
                    className={`min-h-9 rounded-md px-2.5 text-xs font-semibold transition-colors ${reportLang === "en" ? "bg-accent text-white" : "text-muted hover:text-text"}`}
                  >
                    EN
                  </button>
                </div>
                <button type="button" onClick={handleExportPdf} className="button button-secondary">
                  <FileText className="h-4 w-4" aria-hidden="true" />PDF রিপোর্ট
                </button>
              </>
            )}
            <div className="segmented-rail" aria-label="মাস নির্বাচন">
              {(() => {
                const currentMonth = data?.todayStr ? data.todayStr.slice(0, 7) : "";
                const { minMonth, maxMonth } = currentMonth ? getAllowedMonthRange(currentMonth) : { minMonth: "", maxMonth: "" };
                const canPrev = Boolean(month && minMonth && month > minMonth);
                const canNext = Boolean(month && maxMonth && month < maxMonth);
                return (
                  <>
                    <button type="button" aria-label="আগের মাস" disabled={!canPrev} onClick={() => canPrev && setMonth((p) => shiftMonthString(p, -1))} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:opacity-40"><ChevronLeft className="h-4 w-4" aria-hidden="true" /></button>
                    <span className="inline-flex min-w-32 items-center justify-center px-2 text-sm font-semibold tabular-nums text-text">{month ? formatBanglaMonthYear(month) : "লোড হচ্ছে..."}</span>
                    <button type="button" aria-label="পরের মাস" disabled={!canNext} onClick={() => canNext && setMonth((p) => shiftMonthString(p, 1))} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-text disabled:opacity-40"><ChevronRight className="h-4 w-4" aria-hidden="true" /></button>
                  </>
                );
              })()}
            </div>
            <button type="button" disabled={loggingOut} onClick={() => void handleLogout()} className="button button-danger ml-auto">
              <LogOut className="h-4 w-4" aria-hidden="true" />{loggingOut ? "বের হচ্ছে..." : "লগআউট"}
            </button>
          </div>
        </div>
      </header>

      <main id="main-content" className="mx-auto max-w-6xl space-y-5 px-4 pt-6 sm:px-6">
        {errorMsg && (
          <div className="notice notice-error">
            {errorMsg}
          </div>
        )}

        {loading || !data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="surface h-28 animate-pulse p-4"
              />
            ))}
          </div>
        ) : (
          <>
            <section className="surface overflow-hidden" aria-label="প্রতিষ্ঠানের সারসংক্ষেপ">
              <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0">
              <div className="p-4 sm:p-5">
                <p className="flex items-center gap-1.5 text-[12px] text-text-3">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  মোট সদস্য
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-text sm:text-2xl">
                  {toBanglaNumber(data.totalUsers)} জন
                </p>
                <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                  পুরুষ {toBanglaNumber(data.maleCount)} · মহিলা{" "}
                  {toBanglaNumber(data.femaleCount)}
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="flex items-center gap-1.5 text-[12px] text-text-3">
                  <Sunrise className="h-3.5 w-3.5" aria-hidden="true" />
                  আজ ফজর আদায়
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-text sm:text-2xl">
                  {toBanglaNumber(data.fajrDoneTodayCount)} জন
                </p>
                <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                  সক্রিয় {toBanglaNumber(data.activeTodayCount)}
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="flex items-center gap-1.5 text-[12px] text-text-3">
                  <Target className="h-3.5 w-3.5" aria-hidden="true" />
                  সবার মাসিক গড়
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-text sm:text-2xl">
                  {toBanglaNumber(data.averageMonthPoints ?? 0)}/
                  {toBanglaNumber(MAX_DAILY_POINTS)}
                </p>
                <p className="mt-0.5 text-[13px] text-muted tabular-nums">
                  গড় স্কোর {toBanglaNumber(data.averageMonthScore)}%
                </p>
              </div>

              <div className="p-4 sm:p-5">
                <p className="flex items-center gap-1.5 text-[12px] text-text-3">
                  <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
                  পূর্ণ দিন
                </p>
                <p className="mt-1 text-xl font-semibold tabular-nums text-text sm:text-2xl">
                  {toBanglaNumber(data.totalMonthFullDays)} দিন
                </p>
                <p className="mt-0.5 text-[13px] text-muted">
                  এই মাসে
                </p>
              </div>
              </div>
            </section>

            {/* Admin Campaign Control & One-Way Notification Center */}
            <AdminCampaignAndNotifications
              todayStr={data.todayStr}
              users={data.users}
              onCampaignSaved={() => void loadStats(month, true)}
            />

            {/* Org-wide 5 Waqt + Extra Breakdown */}
            <section className="surface p-5 sm:p-6">
              <div>
                <h2 className="section-title">
                  সামগ্রিক ওয়াক্ত ও আমলের পরিসংখ্যান
                </h2>
                <p className="text-sm text-muted">
                  চলতি মাসে সকল সদস্যের সম্মিলিত আদায় ও জামাত হার
                </p>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
                {data.orgWaqtStats.map((w) => (
                  <div
                    key={w.key}
                    className="rounded-xl border border-border bg-surface-2 p-3.5"
                  >
                    <div className="flex items-center justify-between text-sm font-semibold text-text">
                      <span>{w.labelBn}</span>
                      <span className="tabular-nums text-accent">
                        {toBanglaNumber(w.completionPercent)}%
                      </span>
                    </div>
                    <div className="progress-track mt-2.5">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${Math.min(100, w.completionPercent)}%`,
                        }}
                      />
                    </div>
                    <p className="mt-2 text-[13px] tabular-nums text-muted">
                      জামাতে {toBanglaNumber(w.jamatPercent)}%
                    </p>
                  </div>
                ))}
              </div>

              {data.orgExtraStats && data.orgExtraStats.length > 0 && (
                <div className="mt-5 border-t border-border pt-4">
                  <p className="text-sm font-semibold text-text">
                    অন্যান্য আমলের মাসিক হার (কুরআন, হাদীস ও নফল)
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {data.orgExtraStats.map((ex) => (
                      <div
                        key={ex.key}
                        className="rounded-xl border border-border bg-surface-2 p-3.5"
                      >
                        <div className="flex items-center justify-between text-sm font-semibold text-text">
                          <span>{ex.labelBn}</span>
                          <span className="tabular-nums text-accent">
                            {toBanglaNumber(ex.percent)}%
                          </span>
                        </div>
                        <div className="progress-track mt-2.5">
                          <div
                            className="progress-fill"
                            style={{
                              width: `${Math.min(100, ex.percent)}%`,
                            }}
                          />
                        </div>
                        <p className="mt-2 text-[13px] tabular-nums text-muted">
                          {toBanglaNumber(ex.completedDays)} দিন আদায়
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Full Member Directory & Search/Filters */}
            <section className="surface p-5 sm:p-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="section-title">
                    সদস্যদের পূর্ণ তালিকা ({toBanglaNumber(filteredUsers.length)})
                  </h2>
                  <p className="text-sm text-muted">
                    যেকোনো সদস্যে ক্লিক করলে পূর্ণ তথ্য, প্রতিদিনের হিসাব ও এডিট অপশন খুলবে
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 flex-1 sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted" aria-hidden="true" />
                    <label htmlFor="member-search" className="sr-only">নাম বা ইমেইল দিয়ে সদস্য খুঁজুন</label>
                    <input
                      id="member-search"
                      type="search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="নাম বা ইমেইল দিয়ে খুঁজুন..."
                      className="rf-input py-2 pl-9 pr-3 text-sm"
                    />
                  </div>

                  <select
                    aria-label="সাজানোর নিয়ম"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortMode)}
                    className="rf-input w-auto px-3 py-2 text-sm font-semibold"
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
              <div className="mt-4 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: "সবাই" },
                    { id: "active_today", label: "আজ সক্রিয়" },
                    { id: "inactive_today", label: "আজ নিষ্ক্রিয়" },
                    { id: "fajr_done", label: "আজ ফজর আদায়" },
                    { id: "fajr_pending", label: "আজ ফজর বাকি" },
                    { id: "male", label: "পুরুষ" },
                    { id: "female", label: "মহিলা" },
                  ] as const
                ).map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilter(chip.id)}
                    aria-pressed={filter === chip.id}
                    className={`min-h-10 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors ${
                      filter === chip.id
                        ? "border-accent bg-accent text-accent-ink"
                        : "border-border bg-surface-2 text-muted hover:border-border-strong hover:text-text"
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              {/* Users List */}
              {filteredUsers.length === 0 ? (
                <div className="mt-6 rounded-xl border border-dashed border-border bg-surface-2 p-8 text-center text-sm text-muted">
                  কোনো সদস্য পাওয়া যায়নি।
                </div>
              ) : (
                <div className="mt-4">
                  {filteredUsers.map((u) => {
                    const lastActiveBn = u.lastLogDate
                      ? formatBanglaDateHeader(u.lastLogDate).dateBn
                      : "নেই";
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => setSelectedUser(u)}
                        className="hairline-item flex w-full flex-col gap-3 px-3 py-4 text-left transition-colors hover:bg-surface-2 lg:flex-row lg:items-center lg:justify-between"
                      >
                        <div className="min-w-0 flex-1 pl-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-[15px] font-semibold text-text">
                              {u.full_name}
                            </span>
                            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold text-accent">
                              {u.gender === "female" ? "মহিলা" : "পুরুষ"}
                            </span>
                            <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[12px] font-medium text-muted">
                              {u.authProvider === "google" ? "গুগল" : "ইমেইল"}
                            </span>
                          </div>

                          {u.email && (
                            <p className="mt-0.5 flex items-center gap-1.5 truncate text-[13px] text-muted">
                              <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              {u.email}
                            </p>
                          )}

                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[13px] tabular-nums text-muted">
                            <span>
                              মাসিক মোট:{" "}
                              <strong className="text-text">
                                {toBanglaNumber(u.monthTotalPoints ?? 0)} পয়েন্ট
                              </strong>
                            </span>
                            <span>
                              গড়:{" "}
                              <strong className="text-text">
                                {toBanglaNumber(u.monthAveragePoints ?? 0)}/৪৫
                              </strong>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Flame className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
                              ফজর {toBanglaNumber(u.currentFajrStreak)} দিন
                            </span>
                            <span>সর্বশেষ হিসাব: {lastActiveBn}</span>
                          </div>
                        </div>

                        {/* 5-Waqt Points Matrix & Extra Amals */}
                        <div className="w-full shrink-0 rounded-xl border border-border bg-surface p-3 lg:w-[360px]">
                          <div className="flex items-center justify-between gap-2 px-0.5">
                            <span className="text-[12px] font-semibold text-muted">
                              আজকের নামাজ ও আমল
                            </span>
                            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-accent">
                              {toBanglaNumber(u.todayPoints ?? 0)}/
                              {toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট (
                              {toBanglaNumber(u.todayScore ?? 0)}%)
                            </span>
                          </div>

                          <div className="mt-2 grid grid-cols-5 gap-1.5">
                            {PRAYER_METADATA.map((meta) => {
                              const st = u.todayStatuses[meta.key];
                              const done = isPrayerDone(st);
                              const maxPts = getWaqtMaxPoints(meta.key);
                              const pts = u.todayWaqtPoints?.[meta.key] ?? 0;
                              const tileStyle = done
                                ? PRAYER_STATUS_LABELS[st].pillClass
                                : "border-border bg-surface-2 text-muted";

                              return (
                                <div
                                  key={meta.key}
                                  title={`${meta.labelBn}: ${PRAYER_STATUS_LABELS[st].labelBn} (${toBanglaNumber(pts)}/${toBanglaNumber(maxPts)} পয়েন্ট)`}
                                  className={`flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center ${tileStyle}`}
                                >
                                  <span className="text-[11px] font-semibold leading-tight">
                                    {meta.labelBn}
                                  </span>
                                  <span className="mt-0.5 text-[12px] font-bold leading-none tabular-nums">
                                    {toBanglaNumber(pts)}/
                                    {toBanglaNumber(maxPts)}
                                  </span>
                                </div>
                              );
                            })}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center justify-between gap-1 border-t border-border pt-2">
                            <div className="flex flex-wrap items-center gap-1">
                              {EXTRA_AMAL_METADATA.map((ex) => {
                                const exDone = Boolean(u.todayExtras?.[ex.key]);
                                const shortLabel = ex.labelBn.split(" ")[0];
                                return (
                                  <span
                                    key={ex.key}
                                    className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                      exDone
                                        ? "border-accent-line bg-accent-soft text-accent"
                                        : "border-border bg-surface-2 text-muted"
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
                              <span className="rounded-full border border-accent-line bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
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
    </div>
  );
}
