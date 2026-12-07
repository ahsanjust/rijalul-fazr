"use client";

import { useState } from "react";
import { WifiOff } from "lucide-react";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import { bn } from "@/lib/i18n/progressBn";
import type { LeaderboardResponse } from "@/lib/leaderboard";
import type {
  InsightStats,
  MalaBead,
  MalaWindow,
} from "@/lib/progressHelpers";
import { CategoryBreakdown, WaqtBreakdown } from "./Breakdowns";
import { CommunitySection } from "./CommunitySection";
import { HeatmapCard } from "./HeatmapCard";
import { InsightCard } from "./InsightCard";
import { MalaHero } from "./MalaHero";
import { MonthLedger } from "./MonthLedger";
import type { MonthNavProps } from "./MonthNav";
import { ReportCard } from "./ReportCard";
import { WeeklyChart } from "./WeeklyChart";

type MobileSegment = "overview" | "analysis" | "community";

export interface ProgressScreenViewProps {
  analytics: AnalyticsApiResponse;
  monthNav: MonthNavProps;
  malaWindow: MalaWindow;
  malaBeads: MalaBead[];
  insightStats: InsightStats;
  cachedMonths?: Record<string, AnalyticsApiResponse["days"]>;
  leaderboard: LeaderboardResponse | null;
  leaderboardLoading: boolean;
  leaderboardError: boolean;
  isOffline: boolean;
  isStale: boolean;
  onRetryLeaderboard: () => void;
  onJumpToMonth: (monthStr: string) => void;
}

export function ProgressScreenView({
  analytics,
  monthNav,
  malaWindow,
  malaBeads,
  insightStats,
  cachedMonths,
  leaderboard,
  leaderboardLoading,
  leaderboardError,
  isOffline,
  isStale,
  onRetryLeaderboard,
  onJumpToMonth,
}: ProgressScreenViewProps) {
  const [segment, setSegment] = useState<MobileSegment>("overview");

  const isNewMember =
    analytics.loggedDaysCount === 0 &&
    analytics.bestFajrStreak === 0 &&
    Object.keys(analytics.fajrHistory ?? {}).length === 0;

  const recentSeven = analytics.recentSevenDays ?? [];
  const hasRecentLogs =
    analytics.loggedDaysCount > 0 ||
    recentSeven.some((d) => d.points > 0 || d.completedCount > 0);
  const mergedDayDetails = {
    ...(analytics.recentSevenDetails ?? {}),
    ...analytics.dayDetails,
  };

  const showCommunityOnDesktop = segment === "community";

  return (
    <div className="bg-[var(--paper)] pb-2 lg:pb-0">
      <div className="mx-auto w-full max-w-[640px] px-[var(--rf-gutter)] pt-4 lg:max-w-[1100px] lg:pt-6">
        {/* Page title + offline/stale status */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="rf-display m-0 text-[28px] leading-9 font-semibold text-[var(--ink)]">
            {bn.page.title}
          </h1>

          <div className="flex items-center gap-2">
            {isOffline ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-1 text-[13px] font-medium text-[var(--ink-muted)]">
                <WifiOff className="size-3.5" aria-hidden="true" />
                {bn.states.offline}
              </span>
            ) : null}
            {isStale && !isOffline ? (
              <span className="rounded-full bg-[var(--surface-quiet)] px-3 py-1 text-[13px] font-medium text-[var(--ink-muted)]">
                {bn.states.stale}
              </span>
            ) : null}
          </div>
        </div>

        {/* Sticky Segmented Control — 3 tabs on mobile, 2 tabs on desktop */}
        <div className="sticky top-[64px] z-30 mt-3 bg-[var(--paper)]/90 py-2 backdrop-blur-xs lg:static lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
          {/* Mobile 3-segment */}
          <div
            role="tablist"
            aria-label={bn.page.title}
            className="grid h-12 grid-cols-3 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 lg:hidden"
          >
            {(
              [
                ["overview", bn.segments.mobile.overview],
                ["analysis", bn.segments.mobile.analysis],
                ["community", bn.segments.mobile.community],
              ] as const
            ).map(([key, label]) => {
              const active = segment === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSegment(key)}
                  className={`rounded-full text-[14px] font-semibold transition-colors ${
                    active
                      ? "bg-[var(--brand)] text-[var(--on-brand)]"
                      : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Desktop 2-segment */}
          <div
            role="tablist"
            aria-label={bn.page.title}
            className="hidden h-12 max-w-[320px] grid-cols-2 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1 lg:grid"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!showCommunityOnDesktop}
              onClick={() => setSegment("overview")}
              className={`rounded-full text-[14px] font-semibold transition-colors ${
                !showCommunityOnDesktop
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {bn.segments.desktop.mine}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={showCommunityOnDesktop}
              onClick={() => setSegment("community")}
              className={`rounded-full text-[14px] font-semibold transition-colors ${
                showCommunityOnDesktop
                  ? "bg-[var(--brand)] text-[var(--on-brand)]"
                  : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {bn.segments.desktop.community}
            </button>
          </div>
        </div>

        {/* Main content */}
        {showCommunityOnDesktop ? (
          <div className="mt-5">
            <CommunitySection
              leaderboard={leaderboard}
              loading={leaderboardLoading}
              error={leaderboardError}
              isOffline={isOffline}
              onRetry={onRetryLeaderboard}
            />
          </div>
        ) : (
          <div className="mt-4 flex flex-col gap-5 lg:mt-6 lg:grid lg:grid-cols-[400px_minmax(0,648px)] lg:items-start lg:gap-8">
            {/* Left sticky rail on desktop (also Segment 1 top on mobile) */}
            <div
              className={`flex min-w-0 flex-col gap-5 lg:sticky lg:top-6 ${
                segment !== "overview" ? "hidden lg:flex" : ""
              }`}
            >
              <MalaHero
                window={malaWindow}
                beads={malaBeads}
                streak={analytics.currentFajrStreak}
                bestStreak={analytics.bestFajrStreak}
                isNewMember={isNewMember}
              />

              <InsightCard stats={insightStats} />

              <div className="hidden lg:block">
                <ReportCard
                  analytics={analytics}
                  hasRecentLogs={hasRecentLogs}
                  isOffline={isOffline}
                />
              </div>
            </div>

            {/* Right column on desktop */}
            <div className="flex min-w-0 flex-col gap-5">
              {/* Segment 1 items (mobile) + top of right column (desktop) */}
              <div
                className={`flex flex-col gap-5 ${
                  segment !== "overview" ? "hidden lg:flex" : ""
                }`}
              >
                <MonthLedger
                  month={analytics.month}
                  monthNav={monthNav}
                  loggedDays={analytics.loggedDaysCount}
                  fullDays={analytics.fullDaysCount}
                  averagePoints={analytics.monthlyAveragePoints}
                  averagePercent={analytics.monthlyAveragePercent}
                  totalPoints={analytics.monthlyTotalPoints ?? 0}
                  dayDetails={analytics.dayDetails}
                />

                <WeeklyChart
                  todayStr={analytics.todayStr}
                  month={analytics.month}
                  monthDays={analytics.days}
                  recentSevenDays={recentSeven}
                  dayDetails={mergedDayDetails}
                />

                <div className="lg:hidden">
                  <ReportCard
                    analytics={analytics}
                    hasRecentLogs={hasRecentLogs}
                    isOffline={isOffline}
                  />
                </div>

                <CommunitySection
                  leaderboard={leaderboard}
                  loading={leaderboardLoading}
                  error={leaderboardError}
                  isOffline={isOffline}
                  onRetry={onRetryLeaderboard}
                  previewLimit={3}
                  onOpenFull={() => {
                    setSegment("community");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                />
              </div>

              {/* Segment 2 items (mobile) + bottom of right column (desktop) */}
              <div
                className={`flex flex-col gap-5 ${
                  segment !== "analysis" ? "hidden lg:flex" : ""
                }`}
              >
                <HeatmapCard
                  month={analytics.month}
                  todayStr={analytics.todayStr}
                  joinDate={analytics.joinDate}
                  monthNav={monthNav}
                  days={analytics.days}
                  dayDetails={analytics.dayDetails}
                  cachedMonths={cachedMonths}
                  onJumpToMonth={onJumpToMonth}
                />

                <WaqtBreakdown
                  monthNav={monthNav}
                  loggedDays={analytics.loggedDaysCount}
                  waqtStats={analytics.waqtStats}
                  dayDetails={analytics.dayDetails}
                />

                <CategoryBreakdown
                  loggedDays={analytics.loggedDaysCount}
                  days={analytics.days}
                  dayDetails={analytics.dayDetails}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
