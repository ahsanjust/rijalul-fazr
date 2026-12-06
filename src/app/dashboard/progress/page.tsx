"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  WifiOff,
} from "lucide-react";
import {
  formatBanglaMonthYear,
  getAllowedMonthRange,
  shiftMonthString,
  toBanglaNumber,
} from "@/lib/scoring";
import { FajrCampaignCard } from "@/components/progress/FajrCampaignCard";
import { StatsGrid } from "@/components/progress/StatsGrid";
import { ScoreTrendChart } from "@/components/progress/ScoreTrendChart";
import { WeeklyReportCard } from "@/components/progress/WeeklyReportCard";
import { MonthlyHeatmap } from "@/components/progress/MonthlyHeatmap";
import { WaqtProgressList } from "@/components/progress/WaqtProgressList";
import { CategoryBreakdownCard } from "@/components/progress/CategoryBreakdownCard";
import { LeaderboardCard } from "@/components/progress/LeaderboardCard";
import { InlineNotice } from "@/components/ui";
import {
  getCache,
  hasCache,
  setCache,
} from "@/lib/clientCache";
import {
  readOfflineAnalyticsSnapshot,
  readOfflineLeaderboardSnapshot,
  saveOfflineAnalyticsSnapshot,
  saveOfflineLeaderboardSnapshot,
} from "@/lib/offlineSnapshot";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import type { LeaderboardResponse } from "@/lib/leaderboard";

type ProgressTab = "overview" | "prayer" | "leaderboard";

const LAST_MONTH_KEY = "analytics:last";

export default function ProgressPage() {
  const [activeTab, setActiveTab] = useState<ProgressTab>("overview");
  const [boot] = useState(() => {
    const last = getCache<string>(LAST_MONTH_KEY)?.data ?? "";
    const data = last
      ? getCache<AnalyticsApiResponse>(`analytics:${last}`)?.data ?? null
      : null;
    return { month: last, data };
  });

  const [month, setMonth] = useState(boot.month);
  const [data, setData] = useState<AnalyticsApiResponse | null>(boot.data);
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(
    () =>
      boot.month
        ? getCache<LeaderboardResponse>(`leaderboard:${boot.month}`)?.data ??
          null
        : null
  );
  const [loading, setLoading] = useState(!boot.data);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOfflineNotice, setIsOfflineNotice] = useState(false);
  const [leaderboardOffline, setLeaderboardOffline] = useState(false);
  const [leaderboardCachedAt, setLeaderboardCachedAt] = useState<number | null>(
    null
  );
  const [leaderboardError, setLeaderboardError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const prefetchedRef = useRef<Set<string>>(new Set());
  const dataMonthRef = useRef<string>(boot.data?.month ?? "");
  const lbMonthRef = useRef<string>(boot.month);

  useEffect(() => {
    dataMonthRef.current = data?.month ?? "";
  }, [data]);

  useEffect(() => {
    lbMonthRef.current = leaderboard?.month ?? "";
  }, [leaderboard]);

  const prefetchMonth = useCallback(async (target: string) => {
    if (!target || prefetchedRef.current.has(target)) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    prefetchedRef.current.add(target);
    if (hasCache(`analytics:${target}`)) return;

    try {
      const res = await fetch(`/api/analytics?month=${target}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as AnalyticsApiResponse;
      setCache(`analytics:${target}`, json);
      saveOfflineAnalyticsSnapshot(target, json);
    } catch {
      // Prefetch is best-effort only.
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setRetryCount((count) => count + 1);
    };
    const handleOffline = () => {
      setIsOfflineNotice(true);
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    let active = true;

    function applyOfflineAnalyticsFallback(targetMonth: string): string {
      const snap = readOfflineAnalyticsSnapshot(targetMonth || undefined);
      if (snap) {
        setData(snap.data);
        if (!targetMonth && snap.data.month) {
          setMonth(snap.data.month);
        }
        setIsOfflineNotice(true);
        setLoadError(null);
        return snap.data.month;
      }

      if (dataMonthRef.current && (!targetMonth || dataMonthRef.current === targetMonth)) {
        setIsOfflineNotice(true);
        setLoadError(null);
        return dataMonthRef.current;
      }

      setLoadError(
        "অগ্রগতির তথ্য লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।"
      );
      return targetMonth;
    }

    function applyOfflineLeaderboardFallback(targetMonth: string): void {
      const snap =
        readOfflineLeaderboardSnapshot(targetMonth || undefined) ??
        (!targetMonth ? readOfflineLeaderboardSnapshot() : null);

      if (snap) {
        setLeaderboard(snap.data);
        setLeaderboardOffline(true);
        setLeaderboardCachedAt(snap.savedAt || null);
        setLeaderboardError(false);
        return;
      }

      if (lbMonthRef.current && (!targetMonth || lbMonthRef.current === targetMonth)) {
        setLeaderboardOffline(true);
        setLeaderboardError(false);
        return;
      }

      setLeaderboard(null);
      setLeaderboardOffline(false);
      setLeaderboardCachedAt(null);
      setLeaderboardError(true);
    }

    async function load() {
      setLoadError(null);

      // Hydrate cached offline snapshots immediately so cold offline starts paint right away.
      const offlineNow =
        typeof navigator !== "undefined" && navigator.onLine === false;
      if (offlineNow) {
        const resolvedMonth = applyOfflineAnalyticsFallback(month);
        applyOfflineLeaderboardFallback(resolvedMonth);
        if (active) setLoading(false);
        return;
      }

      try {
        const query = month ? `?month=${month}` : "";
        const [res, lbRes] = await Promise.all([
          fetch(`/api/analytics${query}`, { cache: "no-store" }),
          fetch(`/api/leaderboard${query}`, { cache: "no-store" }).catch(
            () => null
          ),
        ]);

        if (!active) return;

        let resolvedMonth = month;
        if (!res.ok) {
          resolvedMonth = applyOfflineAnalyticsFallback(month);
        } else {
          const json = (await res.json()) as AnalyticsApiResponse;
          if (!active) return;

          resolvedMonth = json.month;
          setCache(`analytics:${json.month}`, json);
          setCache(LAST_MONTH_KEY, json.month);
          saveOfflineAnalyticsSnapshot(json.month, json);
          setData(json);
          setIsOfflineNotice(false);
          if (!month) setMonth(json.month);

          // Warm the previous month (within allowed range) so "<" navigation is instant.
          const currentMonth = json.todayStr.slice(0, 7);
          const { minMonth } = getAllowedMonthRange(currentMonth);
          const prevMonth = shiftMonthString(json.month, -1);
          if (prevMonth >= minMonth) {
            void prefetchMonth(prevMonth);
          }
        }

        if (lbRes && lbRes.ok) {
          const lbJson = (await lbRes.json()) as LeaderboardResponse;
          if (active) {
            setCache(`leaderboard:${lbJson.month}`, lbJson);
            saveOfflineLeaderboardSnapshot(lbJson.month, lbJson);
            setLeaderboard(lbJson);
            setLeaderboardOffline(false);
            setLeaderboardCachedAt(Date.now());
            setLeaderboardError(false);
          }
        } else if (active) {
          applyOfflineLeaderboardFallback(resolvedMonth);
        }
      } catch {
        if (!active) return;
        const resolvedMonth = applyOfflineAnalyticsFallback(month);
        applyOfflineLeaderboardFallback(resolvedMonth);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [month, prefetchMonth, retryCount]);

  const goToMonth = useCallback((next: string) => {
    const cached =
      getCache<AnalyticsApiResponse>(`analytics:${next}`)?.data ??
      readOfflineAnalyticsSnapshot(next)?.data;
    const cachedLbEntry = getCache<LeaderboardResponse>(`leaderboard:${next}`);
    const offlineLbEntry = readOfflineLeaderboardSnapshot(next);
    const cachedLb = cachedLbEntry?.data ?? offlineLbEntry?.data ?? null;

    setMonth(next);
    if (cachedLb) {
      setLeaderboard(cachedLb);
      setLeaderboardOffline(!cachedLbEntry);
      setLeaderboardCachedAt(
        cachedLbEntry?.updatedAt ?? offlineLbEntry?.savedAt ?? null
      );
      setLeaderboardError(false);
    }
    if (cached) {
      setData(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
  }, []);

  const currentMonth = data?.todayStr ? data.todayStr.slice(0, 7) : "";
  const { minMonth, maxMonth } = currentMonth
    ? getAllowedMonthRange(currentMonth)
    : { minMonth: "", maxMonth: "" };
  const canGoPrev = Boolean(month && minMonth && month > minMonth);
  const canGoNext = Boolean(month && maxMonth && month < maxMonth);

  const myRank = leaderboard?.myEntry?.rank ?? null;
  const totalParticipants = leaderboard?.totalParticipants ?? 0;

  return (
    <div className="space-y-5 px-4 pt-4 pb-12 sm:space-y-6 sm:px-8 sm:pt-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow mb-1">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>মাসিক ও সাপ্তাহিক বিশ্লেষণ</span>
          </p>
          <h1 className="page-title">অগ্রগতি</h1>
        </div>

        <div className="segmented-rail self-start sm:self-auto">
          <button
            type="button"
            aria-label="আগের মাস"
            disabled={!canGoPrev}
            onClick={() => canGoPrev && goToMonth(shiftMonthString(month, -1))}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full text-muted transition-colors hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span
            className="inline-flex min-w-28 items-center justify-center px-2 text-[13px] font-semibold text-text tabular-nums sm:min-w-32 sm:text-sm"
            aria-live="polite"
          >
            {month ? formatBanglaMonthYear(month) : "লোড হচ্ছে..."}
          </span>
          <button
            type="button"
            aria-label="পরের মাস"
            disabled={!canGoNext}
            onClick={() => canGoNext && goToMonth(shiftMonthString(month, 1))}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full text-muted transition-colors hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="তথ্য রিফ্রেশ করুন"
            title="তথ্য রিফ্রেশ করুন"
            onClick={() => {
              setLoading(true);
              setRetryCount((count) => count + 1);
            }}
            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-full border-l border-border pl-1 text-muted transition-colors hover:text-accent"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* 3 clean section tabs */}
      <div
        className="segmented-rail grid w-full grid-cols-3"
        role="group"
        aria-label="অগ্রগতির বিভাগ"
      >
        {(
          [
            { id: "overview", label: "সারসংক্ষেপ" },
            { id: "prayer", label: "নামাজ ও চিত্র" },
            {
              id: "leaderboard",
              label:
                myRank && totalParticipants > 0
                  ? `লিডারবোর্ড · #${toBanglaNumber(myRank)}`
                  : "লিডারবোর্ড",
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className="segmented-tab min-h-10 px-2 text-[12px] whitespace-nowrap sm:text-[13px]"
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loadError && (
        <InlineNotice tone="error">
          <p>{loadError}</p>
          <button
            type="button"
            className="button button-secondary mt-2"
            onClick={() => {
              setLoading(true);
              setRetryCount((count) => count + 1);
            }}
          >
            আবার চেষ্টা করুন
          </button>
        </InlineNotice>
      )}

      {isOfflineNotice && !loadError && (
        <div
          role="status"
          className="notice notice-warning flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <WifiOff
              className="h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <p className="text-sm text-text">
              অফলাইন মোডে আছেন — সর্বশেষ সংরক্ষিত অগ্রগতি দেখানো হচ্ছে।
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRetryCount((count) => count + 1);
            }}
            className="action-pill shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            রিফ্রেশ করুন
          </button>
        </div>
      )}

      {loading || !data ? (
        !loadError ? (
          <div className="space-y-4" aria-label="অগ্রগতি লোড হচ্ছে">
            <div className="h-36 animate-pulse rounded-2xl bg-surface-muted" />
            <div className="h-64 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        ) : null
      ) : (
        <>
          {data.loggedDaysCount === 0 && activeTab !== "leaderboard" && (
            <div className="surface flex items-start gap-3.5 rounded-2xl p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-base font-semibold text-text">
                  এই মাসে এখনো কোনো নামাজের হিসাব রাখা হয়নি
                </p>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  আজ থেকে ৫ ওয়াক্তের হিসাব শুরু করুন। প্রতিদিনের হিসাব এখানে যোগ হবে।
                </p>
                <Link href="/dashboard" className="button button-primary mt-3.5 whitespace-nowrap">
                  আজকের হিসাব শুরু করুন
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}

          {activeTab === "overview" && (
            <div className="space-y-5">
              <FajrCampaignCard
                currentFajrStreak={data.currentFajrStreak}
                bestFajrStreak={data.bestFajrStreak}
                fajrGoalDays={data.fajrGoalDays}
                fajrCompletedInWindow={data.fajrCompletedInWindow}
                myRank={myRank}
                totalParticipants={totalParticipants}
                onOpenLeaderboard={() => setActiveTab("leaderboard")}
              />

              <WeeklyReportCard
                month={data.month}
                todayStr={data.todayStr}
                days={data.days}
                dayDetails={data.dayDetails}
              />

              <StatsGrid
                monthlyAveragePoints={data.monthlyAveragePoints ?? 0}
                monthlyAveragePercent={data.monthlyAveragePercent}
                monthlyTotalPoints={data.monthlyTotalPoints ?? 0}
                monthlyQazaCount={data.monthlyQazaCount ?? 0}
                fullDaysCount={data.fullDaysCount}
                loggedDaysCount={data.loggedDaysCount}
              />

              <ScoreTrendChart
                month={data.month}
                todayStr={data.todayStr}
                days={data.days}
                recentSevenDays={data.recentSevenDays}
              />
            </div>
          )}

          {activeTab === "prayer" && (
            <div className="space-y-5">
              <MonthlyHeatmap
                key={data.month}
                month={data.month}
                days={data.days}
                dayDetails={data.dayDetails}
                todayStr={data.todayStr}
              />

              <div className="grid gap-5 lg:grid-cols-2 lg:items-stretch">
                <WaqtProgressList
                  waqtStats={data.waqtStats}
                  gender={data.gender ?? "male"}
                />
                {data.categoryStats && data.categoryStats.length > 0 && (
                  <CategoryBreakdownCard categoryStats={data.categoryStats} />
                )}
              </div>
            </div>
          )}

          {activeTab === "leaderboard" && (
            <div>
              {leaderboard && leaderboard.totalParticipants > 0 ? (
                <LeaderboardCard
                  leaderboard={leaderboard}
                  isOfflineCached={leaderboardOffline}
                  cachedAt={leaderboardCachedAt}
                />
              ) : leaderboardError ? (
                <div className="surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
                  <p className="text-sm text-muted">
                    লিডারবোর্ড এই মুহূর্তে লোড করা যায়নি।
                  </p>
                  <button
                    type="button"
                    onClick={() => setRetryCount((count) => count + 1)}
                    className="button button-secondary"
                  >
                    আবার চেষ্টা করুন
                  </button>
                </div>
              ) : (
                <div className="surface rounded-2xl p-6 text-center text-sm text-muted">
                  এই মাসে এখনো লিডারবোর্ডের কোনো তথ্য পাওয়া যায়নি।
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
