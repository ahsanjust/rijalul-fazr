"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import {
  formatBanglaMonthYear,
  getAllowedMonthRange,
  shiftMonthString,
} from "@/lib/scoring";
import { FajrCampaignCard } from "@/components/progress/FajrCampaignCard";
import { StatsGrid } from "@/components/progress/StatsGrid";
import { ScoreTrendChart } from "@/components/progress/ScoreTrendChart";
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
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import type { LeaderboardResponse } from "@/lib/leaderboard";

const LAST_MONTH_KEY = "analytics:last";

export default function ProgressPage() {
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
  const [leaderboardError, setLeaderboardError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const prefetchedRef = useRef<Set<string>>(new Set());

  const prefetchMonth = useCallback(async (target: string) => {
    if (!target || prefetchedRef.current.has(target)) return;
    prefetchedRef.current.add(target);
    if (hasCache(`analytics:${target}`)) return;

    try {
      const res = await fetch(`/api/analytics?month=${target}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as AnalyticsApiResponse;
      setCache(`analytics:${target}`, json);
    } catch {
      // Prefetch is best-effort only.
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoadError(null);
      try {
        const query = month ? `?month=${month}` : "";
        const [res, lbRes] = await Promise.all([
          fetch(`/api/analytics${query}`, { cache: "no-store" }),
          fetch(`/api/leaderboard${query}`, { cache: "no-store" }).catch(
            () => null
          ),
        ]);
        if (!res.ok) {
          if (active) setLoadError("অগ্রগতির তথ্য লোড করা যায়নি। আবার চেষ্টা করুন।");
          return;
        }

        const json = (await res.json()) as AnalyticsApiResponse;
        if (!active) return;

        setCache(`analytics:${json.month}`, json);
        setCache(LAST_MONTH_KEY, json.month);
        setData(json);
        if (!month) setMonth(json.month);

        if (lbRes && lbRes.ok) {
          const lbJson = (await lbRes.json()) as LeaderboardResponse;
          if (active) {
            setCache(`leaderboard:${lbJson.month}`, lbJson);
            setLeaderboard(lbJson);
            setLeaderboardError(false);
          }
        } else if (active) {
          setLeaderboardError(true);
        }

        // Warm the previous month (within allowed range) so "<" navigation is instant.
        const currentMonth = json.todayStr.slice(0, 7);
        const { minMonth } = getAllowedMonthRange(currentMonth);
        const prevMonth = shiftMonthString(json.month, -1);
        if (prevMonth >= minMonth) {
          void prefetchMonth(prevMonth);
        }
      } catch {
        if (active) setLoadError("অগ্রগতির তথ্য লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।");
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
    const cached = getCache<AnalyticsApiResponse>(`analytics:${next}`)?.data;
    const cachedLb = getCache<LeaderboardResponse>(`leaderboard:${next}`)?.data;
    setMonth(next);
    if (cachedLb) setLeaderboard(cachedLb);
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

  return (
    <div className="space-y-8 px-4 pt-5 pb-12 sm:px-8">
      <header className="page-header pb-2">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>মাসিক বিশ্লেষণ</span>
          </p>
          <h1 className="page-title">অগ্রগতি</h1>
          <p className="page-description">আপনার নামাজ ও আমলের মাসিক হিসাব</p>
        </div>
        <div className="segmented-rail">
          <button
            type="button"
            aria-label="আগের মাস"
            disabled={!canGoPrev}
            onClick={() => canGoPrev && goToMonth(shiftMonthString(month, -1))}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-muted transition-colors hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <span
            className="inline-flex min-w-36 items-center justify-center px-3 text-sm font-semibold text-text tabular-nums"
            aria-live="polite"
          >
            {month ? formatBanglaMonthYear(month) : "লোড হচ্ছে..."}
          </span>
          <button
            type="button"
            aria-label="পরের মাস"
            disabled={!canGoNext}
            onClick={() => canGoNext && goToMonth(shiftMonthString(month, 1))}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full text-muted transition-colors hover:text-text disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="তথ্য রিফ্রেশ করুন"
            title="তথ্য রিফ্রেশ করুন"
            onClick={() => {
              setLoading(true);
              setRetryCount((count) => count + 1);
            }}
            className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-full border-l border-border pl-1 text-muted transition-colors hover:text-accent"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
          </button>
        </div>
      </header>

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

      {loading || !data ? (
        !loadError ? (
          <div className="space-y-4" aria-label="অগ্রগতি লোড হচ্ছে">
            <div className="h-28 animate-pulse rounded-2xl bg-surface-muted" />
            <div className="h-96 animate-pulse rounded-2xl bg-surface-muted" />
          </div>
        ) : null
      ) : (
        <>
          {data.loggedDaysCount === 0 && (
            <div className="surface flex items-start gap-3.5 p-5">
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

          <StatsGrid
            monthlyAveragePoints={data.monthlyAveragePoints ?? 0}
            monthlyAveragePercent={data.monthlyAveragePercent}
            monthlyTotalPoints={data.monthlyTotalPoints ?? 0}
            monthlyQazaCount={data.monthlyQazaCount ?? 0}
            fullDaysCount={data.fullDaysCount}
            loggedDaysCount={data.loggedDaysCount}
          />

          <div className="grid gap-8 lg:grid-cols-5 lg:items-stretch lg:gap-12">
            <div className="lg:col-span-3">
              <MonthlyHeatmap
                key={data.month}
                month={data.month}
                days={data.days}
                dayDetails={data.dayDetails}
                todayStr={data.todayStr}
              />
            </div>
            <div className="lg:col-span-2">
              <WaqtProgressList
                waqtStats={data.waqtStats}
                gender={data.gender ?? "male"}
              />
            </div>
          </div>

          <ScoreTrendChart
            month={data.month}
            todayStr={data.todayStr}
            days={data.days}
            recentSevenDays={data.recentSevenDays}
          />

          <FajrCampaignCard
            currentFajrStreak={data.currentFajrStreak}
            bestFajrStreak={data.bestFajrStreak}
            fajrGoalDays={data.fajrGoalDays}
            fajrCompletedInWindow={data.fajrCompletedInWindow}
          />

          <div className="grid gap-8 lg:grid-cols-5 lg:items-start lg:gap-12">
            {data.categoryStats && data.categoryStats.length > 0 && (
              <div
                className={
                  leaderboard && leaderboard.totalParticipants > 0
                    ? "lg:col-span-2"
                    : "lg:col-span-5"
                }
              >
                <CategoryBreakdownCard categoryStats={data.categoryStats} />
              </div>
            )}
            {leaderboard && leaderboard.totalParticipants > 0 ? (
              <div className="lg:col-span-3">
                <LeaderboardCard leaderboard={leaderboard} />
              </div>
            ) : leaderboardError ? (
              <div className="surface flex flex-wrap items-center justify-between gap-3 p-5 lg:col-span-3">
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
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
