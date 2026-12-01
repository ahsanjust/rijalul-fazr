"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Home } from "lucide-react";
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
import { AtmosphericHeader } from "@/components/AtmosphericHeader";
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
      try {
        const query = month ? `?month=${month}` : "";
        const [res, lbRes] = await Promise.all([
          fetch(`/api/analytics${query}`, { cache: "no-store" }),
          fetch(`/api/leaderboard${query}`, { cache: "no-store" }).catch(
            () => null
          ),
        ]);
        if (!res.ok) return;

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
          }
        }

        // Warm the previous month (within allowed range) so "<" navigation is instant.
        const currentMonth = json.todayStr.slice(0, 7);
        const { minMonth } = getAllowedMonthRange(currentMonth);
        const prevMonth = shiftMonthString(json.month, -1);
        if (prevMonth >= minMonth) {
          void prefetchMonth(prevMonth);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [month, prefetchMonth]);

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
    <div className="space-y-4 px-3 pt-6 pb-8 sm:px-4">
      {/* Atmospheric Progress Hero + Glassmorphic Month Selector */}
      <AtmosphericHeader
        as="header"
        imageSrc="/images/ikss/central-mosque-blue-hour.png"
        imageAlt="যবিপ্রবি কেন্দ্রীয় মসজিদ"
        className="rounded-3xl px-5 py-5 sm:px-6 sm:py-6"
      >
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Link
                href="/"
                title="মূল পাতায় যান"
                className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-white/20 bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-50 backdrop-blur-md transition-colors hover:bg-white/22 lg:hidden"
              >
                <Home className="h-3 w-3" />
                মূল পাতা
              </Link>
              <p className="text-xs font-semibold tracking-wide text-amber-200/95">
                রিজালুল-ফজর · আপনার আমলের যাত্রা
              </p>
            </div>
            <h1 className="text-2xl font-bold text-white">অগ্রগতি</h1>
            <p className="mt-1 text-xs text-emerald-100/85">
              দৈনিক ধারাবাহিকতা, হিটম্যাপ ও ওয়াক্তভিত্তিক মূল্যায়ন
            </p>
          </div>

          <div className="flex items-center gap-1.5 self-start rounded-full border border-white/15 bg-[#051e13]/65 px-2 py-1.5 shadow-sm backdrop-blur-md sm:self-auto">
            <button
              type="button"
              aria-label="আগের মাস"
              disabled={!canGoPrev}
              onClick={() => canGoPrev && goToMonth(shiftMonthString(month, -1))}
              className="flex h-9 w-9 items-center justify-center rounded-full text-emerald-50 transition-transform duration-100 active:scale-90 hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[105px] text-center text-sm font-semibold text-white">
              {month ? formatBanglaMonthYear(month) : "..."}
            </span>
            <button
              type="button"
              aria-label="পরের মাস"
              disabled={!canGoNext}
              onClick={() => canGoNext && goToMonth(shiftMonthString(month, 1))}
              className="flex h-9 w-9 items-center justify-center rounded-full text-emerald-50 transition-transform duration-100 active:scale-90 hover:bg-white/15 hover:text-white disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </AtmosphericHeader>

      {loading || !data ? (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="mb-card h-32 animate-pulse bg-white/70 p-4"
              />
            ))}
          </div>
          <div className="mb-card h-64 animate-pulse bg-white/70 p-4" />
          <div className="mb-card h-72 animate-pulse bg-white/70 p-4" />
        </div>
      ) : (
        <>
          {data.loggedDaysCount === 0 && (
            <div className="mb-card flex items-start gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
                <CalendarDays className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1a241d]">
                  এই মাসে এখনো কোনো নামাজের হিসাব রাখা হয়নি
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#667068]">
                  আজ থেকে ৫ ওয়াক্তের হিসাব শুরু করুন—প্রতিটি দিন এখানে জমা হতে থাকবে।
                </p>
                <Link
                  href="/dashboard"
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#0e5b3a] px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#0b492e] active:scale-[0.98]"
                >
                  আজকের নামাজ হিসাব করুন
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          )}

          <FajrCampaignCard
            currentFajrStreak={data.currentFajrStreak}
            bestFajrStreak={data.bestFajrStreak}
            fajrGoalDays={data.fajrGoalDays}
            fajrCompletedInWindow={data.fajrCompletedInWindow}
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

          <div className="grid gap-4 md:gap-5 lg:grid-cols-5 lg:items-stretch">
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

          <div className="grid gap-4 md:gap-5 lg:grid-cols-5 lg:items-start">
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
            {leaderboard && leaderboard.totalParticipants > 0 && (
              <div className="lg:col-span-3">
                <LeaderboardCard leaderboard={leaderboard} />
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
