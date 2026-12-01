"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Search,
  Sunrise,
  Target,
  Trophy,
  Users,
  X,
} from "lucide-react";
import {
  formatBanglaMonthYear,
  isPrayerDone,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  AdminOverviewResponse,
  AdminUserStat,
  EXTRA_AMAL_METADATA,
  MAX_DAILY_POINTS,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
  UserRole,
} from "@/types/amal";

function shiftMonth(monthStr: string, delta: number): string {
  const [y, m] = monthStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1, 12, 0, 0));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

type FilterMode = "all" | "fajr_done" | "fajr_pending" | "male" | "female";
type SortMode = "score" | "streak" | "today";

export function AdminDashboardView() {
  const [month, setMonth] = useState("");
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterMode>("all");
  const [sortBy, setSortBy] = useState<SortMode>("score");
  const [selectedUser, setSelectedUser] = useState<AdminUserStat | null>(null);
  const [roleUpdating, setRoleUpdating] = useState(false);
  const [roleFeedback, setRoleFeedback] = useState<string | null>(null);

  async function handleToggleUserRole(target: AdminUserStat) {
    const nextRole: UserRole = target.role === "admin" ? "member" : "admin";
    setRoleUpdating(true);
    setRoleFeedback(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: target.id, role: nextRole }),
      });
      const json = (await res.json().catch(() => null)) as {
        error?: string;
        user?: { id: string; role: UserRole };
      } | null;

      if (!res.ok || !json?.user) {
        throw new Error(json?.error ?? "রোল পরিবর্তন করা যায়নি।");
      }

      const updatedRole = json.user.role;
      setSelectedUser((prev) =>
        prev && prev.id === target.id ? { ...prev, role: updatedRole } : prev
      );
      setData((prev) =>
        prev
          ? {
              ...prev,
              users: prev.users.map((u) =>
                u.id === target.id ? { ...u, role: updatedRole } : u
              ),
            }
          : prev
      );
      setRoleFeedback(
        updatedRole === "admin"
          ? "সদস্যকে অ্যাডমিন অনুমতি দেওয়া হয়েছে।"
          : "অ্যাডমিন অনুমতি সরিয়ে সাধারণ সদস্য করা হয়েছে।"
      );
    } catch (err) {
      setRoleFeedback(
        err instanceof Error ? err.message : "রোল পরিবর্তন করা যায়নি।"
      );
    } finally {
      setRoleUpdating(false);
    }
  }

  // Modal accessibility: Escape closes it and the page behind stops scrolling.
  useEffect(() => {
    if (!selectedUser) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectedUser(null);
        setRoleFeedback(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [selectedUser]);

  useEffect(() => {
    let active = true;
    async function load() {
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
    void load();
    return () => {
      active = false;
    };
  }, [month]);

  const filteredUsers = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();

    return data.users
      .filter((u) => {
        if (q && !u.full_name.toLowerCase().includes(q)) return false;
        if (filter === "fajr_done") return isPrayerDone(u.todayStatuses.fajr);
        if (filter === "fajr_pending")
          return !isPrayerDone(u.todayStatuses.fajr);
        if (filter === "male") return u.gender === "male";
        if (filter === "female") return u.gender === "female";
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "streak") return b.currentFajrStreak - a.currentFajrStreak;
        if (sortBy === "today") return b.todayPoints - a.todayPoints;
        return b.monthAveragePoints - a.monthAveragePoints;
      });
  }, [data, search, filter, sortBy]);

  function handleExportCsv() {
    if (!data || data.users.length === 0) return;
    const headers = [
      "Name",
      "Gender",
      "GoalDays",
      "TodayCompletedWaqts",
      "TodayPoints45",
      "TodayScorePct",
      "MonthAvgPoints45",
      "MonthAvgScorePct",
      "MonthLoggedDays",
      "MonthFullDays",
      "QuranDays",
      "HadithDays",
      "NaflDays",
      "CurrentFajrStreak",
      "BestFajrStreak",
      "MonthJamatCount",
    ];
    const rows = filteredUsers.map((u) => [
      `"${u.full_name.replace(/"/g, '""')}"`,
      u.gender,
      u.fajr_goal_days,
      u.todayCompletedCount,
      u.todayPoints,
      u.todayScore,
      u.monthAveragePoints,
      u.monthAverageScore,
      u.monthLoggedDays,
      u.monthFullDays,
      u.monthExtraCounts?.quran_recitation ?? 0,
      u.monthExtraCounts?.hadith_reading ?? 0,
      u.monthExtraCounts?.nafl_prayer ?? 0,
      u.currentFajrStreak,
      u.bestFajrStreak,
      u.monthJamatCount,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rijalul-fazr-${data.month}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Revoking synchronously can cancel the download in some browsers.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return (
    <div className="min-h-screen bg-[#f5f3ec] pb-10 sm:pb-14">
      {/* Curved Admin Header */}
      <header className="islamic-pattern-bg rounded-b-[2rem] px-4 pt-5 pb-7 text-white shadow-sm sm:px-5 sm:pt-6 sm:pb-8">
        <div className="mx-auto max-w-4xl lg:max-w-5xl">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              আমার আমলে ফিরুন
            </Link>

            <div className="flex flex-wrap items-center gap-2">
              {data && data.users.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-white/25"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV ডাউনলোড
                </button>
              )}

              <div className="flex items-center gap-1.5 rounded-full bg-white/15 px-2 py-1">
                <button
                  type="button"
                  aria-label="আগের মাস"
                  disabled={!month}
                  onClick={() => month && setMonth((p) => shiftMonth(p, -1))}
                  className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/20 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="min-w-[96px] text-center text-xs font-semibold">
                  {month ? formatBanglaMonthYear(month) : "..."}
                </span>
                <button
                  type="button"
                  aria-label="পরের মাস"
                  disabled={!month}
                  onClick={() => month && setMonth((p) => shiftMonth(p, 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/20 disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <p className="text-xs font-medium text-emerald-100/90">
              JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)
            </p>
            <h1 className="mt-1 text-xl font-bold sm:text-2xl md:text-3xl">
              রিজালুল-ফজর · অ্যাডমিন ড্যাশবোর্ড
            </h1>
            <p className="mt-1 text-xs text-emerald-100/90">
              সব অংশগ্রহণকারীর ৫ ওয়াক্ত নামাজ, ফজর স্ট্রিক ও মাসিক পরিসংখ্যান
            </p>
          </div>
        </div>
      </header>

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

            {/* Org-wide 5 Waqt Breakdown */}
            <section className="mb-card p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-[#1a241d]">
                    সকল সদস্যের ওয়াক্তভিত্তিক পরিসংখ্যান
                  </h2>
                  <p className="text-xs text-[#667068]">
                    এই মাসে মোট হিসাব রাখা দিনের ওপর আদায় ও জামাত হার
                  </p>
                </div>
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

            {/* All Users List & Search/Filters */}
            <section className="mb-card p-4 sm:p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#1a241d]">
                    সদস্যদের তালিকা ({toBanglaNumber(filteredUsers.length)})
                  </h2>
                  <p className="text-xs text-[#667068]">
                    বিস্তারিত দেখতে যেকোনো সদস্যের কার্ডে ক্লিক করুন
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative min-w-0 flex-1 sm:w-52">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#667068]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="নাম দিয়ে খুঁজুন..."
                      className="w-full rounded-xl border border-[#e8e3d7] bg-[#faf8f3] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0e5b3a] focus:bg-white"
                    />
                  </div>

                  <select
                    aria-label="সাজানোর নিয়ম"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortMode)}
                    className="rounded-xl border border-[#e8e3d7] bg-[#faf8f3] px-3 py-2 text-xs font-semibold text-[#1a241d] outline-none focus:border-[#0e5b3a]"
                  >
                    <option value="score">বেশি পয়েন্ট</option>
                    <option value="streak">ফজর স্ট্রিক</option>
                    <option value="today">আজকের পয়েন্ট</option>
                  </select>
                </div>
              </div>

              {/* Filter Chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "all", label: "সবাই" },
                    { id: "fajr_done", label: "আজ ফজর পড়েছে" },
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
                  {filteredUsers.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setSelectedUser(u);
                        setRoleFeedback(null);
                      }}
                      className="flex w-full flex-col gap-2.5 rounded-2xl border border-[#ebe6da] bg-[#faf8f3]/70 p-3 text-left transition-colors hover:border-[#0e5b3a]/40 hover:bg-white sm:flex-row sm:items-center sm:justify-between sm:p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-bold text-[#1a241d]">
                            {u.full_name}
                          </span>
                          <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-semibold text-[#0e5b3a]">
                            {u.gender === "female" ? "মহিলা" : "পুরুষ"}
                          </span>
                          {u.role === "admin" && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                              অ্যাডমিন
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-[#667068]">
                          <span>
                            আজ:{" "}
                            <strong className="text-[#0e5b3a]">
                              {toBanglaNumber(u.todayPoints ?? 0)}/
                              {toBanglaNumber(MAX_DAILY_POINTS)}
                            </strong>
                          </span>
                          <span>
                            মাসিক গড়:{" "}
                            <strong className="text-[#1a241d]">
                              {toBanglaNumber(u.monthAveragePoints ?? 0)}/
                              {toBanglaNumber(MAX_DAILY_POINTS)}
                            </strong>{" "}
                            ({toBanglaNumber(u.monthAverageScore)}%)
                          </span>
                          <span className="inline-flex items-center gap-0.5">
                            <Flame className="h-3 w-3 text-orange-500" />
                            ফজর স্ট্রিক:{" "}
                            <strong className="text-[#1a241d]">
                              {toBanglaNumber(u.currentFajrStreak)} দিন
                            </strong>
                          </span>
                          <span>
                            হিসাব:{" "}
                            <strong className="text-[#1a241d]">
                              {toBanglaNumber(u.monthLoggedDays)} দিন
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Today's 5-Waqt Mini Pills */}
                      <div className="flex shrink-0 items-center gap-1.5">
                        {PRAYER_METADATA.map((meta) => {
                          const st = u.todayStatuses[meta.key];
                          const done = isPrayerDone(st);
                          return (
                            <span
                              key={meta.key}
                              title={`${meta.labelBn}: ${PRAYER_STATUS_LABELS[st].labelBn}`}
                              className={`flex h-6 w-6 items-center justify-center rounded-full border text-[10px] font-bold sm:h-7 sm:w-7 ${
                                done
                                  ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                                  : "border-[#e8e3d7] bg-white text-[#667068]"
                              }`}
                            >
                              {meta.labelBn.slice(0, 1)}
                            </span>
                          );
                        })}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>

      {/* User Detail Modal */}
      {selectedUser && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-detail-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          onClick={() => {
            setSelectedUser(null);
            setRoleFeedback(null);
          }}
        >
          <div
            className="mb-card max-h-[86vh] w-full max-w-md overflow-y-auto p-4 sm:p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="admin-detail-title"
                  className="text-lg font-bold text-[#1a241d]"
                >
                  {selectedUser.full_name}
                </h3>
                <p className="text-xs text-[#667068]">
                  {selectedUser.gender === "female" ? "মহিলা" : "পুরুষ"} · লক্ষ্য{" "}
                  {toBanglaNumber(selectedUser.fajr_goal_days)} দিন · সর্বোচ্চ
                  ফজর স্ট্রিক {toBanglaNumber(selectedUser.bestFajrStreak)} দিন
                </p>
              </div>
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => {
                  setSelectedUser(null);
                  setRoleFeedback(null);
                }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#667068] hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* In-App Role Management */}
            <div className="mt-3 rounded-2xl border border-[#ebe6da] bg-[#faf8f3] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <span className="text-[#667068]">বর্তমান ভূমিকা: </span>
                  <strong
                    className={
                      selectedUser.role === "admin"
                        ? "text-amber-700"
                        : "text-[#0e5b3a]"
                    }
                  >
                    {selectedUser.role === "admin" ? "অ্যাডমিন" : "সাধারণ সদস্য"}
                  </strong>
                </div>
                <button
                  type="button"
                  disabled={roleUpdating}
                  onClick={() => void handleToggleUserRole(selectedUser)}
                  className={`rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-60 ${
                    selectedUser.role === "admin"
                      ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                      : "border-[#d8ebdf] bg-[#e7f3ec] text-[#0e5b3a] hover:bg-[#d7ecdf]"
                  }`}
                >
                  {roleUpdating
                    ? "আপডেট হচ্ছে..."
                    : selectedUser.role === "admin"
                      ? "সদস্যে নামান"
                      : "অ্যাডমিন বানান"}
                </button>
              </div>
              {roleFeedback && (
                <p className="mt-1.5 text-[11px] font-medium text-[#0e5b3a]">
                  {roleFeedback}
                </p>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#faf8f3] p-2.5">
                <p className="text-base font-bold text-[#0e5b3a]">
                  {toBanglaNumber(selectedUser.monthAveragePoints ?? 0)}/
                  {toBanglaNumber(MAX_DAILY_POINTS)}
                </p>
                <p className="text-[11px] text-[#667068]">
                  মাসিক গড় ({toBanglaNumber(selectedUser.monthAverageScore)}%)
                </p>
              </div>
              <div className="rounded-xl bg-[#faf8f3] p-2.5">
                <p className="text-base font-bold text-[#1a241d]">
                  {toBanglaNumber(selectedUser.monthFullDays)} দিন
                </p>
                <p className="text-[11px] text-[#667068]">৫/৫ পূর্ণ দিন</p>
              </div>
              <div className="rounded-xl bg-[#faf8f3] p-2.5">
                <p className="text-base font-bold text-[#1a241d]">
                  {toBanglaNumber(selectedUser.monthJamatCount)} বার
                </p>
                <p className="text-[11px] text-[#667068]">মোট জামাত</p>
              </div>
            </div>

            {selectedUser.monthExtraCounts && (
              <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                {EXTRA_AMAL_METADATA.map((item) => (
                  <div
                    key={item.key}
                    className="rounded-xl border border-[#ebe6da] bg-[#faf8f3] p-2"
                  >
                    <p className="text-sm font-bold text-[#0e5b3a]">
                      {toBanglaNumber(selectedUser.monthExtraCounts[item.key])}{" "}
                      দিন
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-[#667068]">
                      {item.labelBn}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-4 space-y-2">
              <p className="text-xs font-bold text-[#1a241d]">
                এই মাসের ওয়াক্তভিত্তিক হিসাব
              </p>
              {PRAYER_METADATA.map((meta) => {
                const count = selectedUser.waqtCompletedCounts[meta.key];
                const jamat = selectedUser.waqtJamatCounts[meta.key];
                const todaySt = selectedUser.todayStatuses[meta.key];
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
        </div>
      )}
    </div>
  );
}
