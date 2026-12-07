"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import type { AnalyticsApiResponse } from "@/app/api/analytics/route";
import { ProgressScreenView } from "@/components/progress/v2/ProgressScreenView";
import { getCache, isCacheFresh, setCache } from "@/lib/clientCache";
import { bn } from "@/lib/i18n/progressBn";
import type { LeaderboardResponse } from "@/lib/leaderboard";
import {
  readOfflineAnalyticsSnapshot,
  readOfflineLeaderboardSnapshot,
  saveOfflineAnalyticsSnapshot,
  saveOfflineLeaderboardSnapshot,
} from "@/lib/offlineSnapshot";
import { getPhase } from "@/lib/prayerPhase";
import {
  calculateJashorePrayerTimes,
  getAmalDateString,
} from "@/lib/prayerTimes";
import {
  getMalaBeads,
  getMalaWindow,
  type InsightDay,
  type InsightStats,
  type MalaDayData,
} from "@/lib/progressHelpers";
import { getAllowedMonthRange, shiftMonthString } from "@/lib/scoring";
import type { CampaignSettings, MonthlyProgressAnalytics } from "@/types/amal";

const LAST_MONTH_KEY = "analytics:last";
const SSR_SAFE_NOW = new Date("2026-12-06T06:00:00.000Z");

export default function ProgressPage() {
  const [clockNow, setClockNow] = useState<Date>(SSR_SAFE_NOW);
  useEffect(() => {
    const id = window.setTimeout(() => setClockNow(new Date()), 0);
    return () => window.clearTimeout(id);
  }, []);
  const [boot] = useState(() => {
    const last = getCache<string>(LAST_MONTH_KEY)?.data ?? "";
    const data = last
      ? getCache<AnalyticsApiResponse>(`analytics:${last}`)?.data ?? null
      : null;
    return { month: last, data };
  });

  const [month, setMonth] = useState(boot.month);
  const [data, setData] = useState<AnalyticsApiResponse | null>(boot.data);
  const [campaign, setCampaign] = useState<CampaignSettings | null>(
    () => getCache<CampaignSettings>("campaign")?.data ?? null
  );
  const [leaderboard, setLeaderboard] = useState<LeaderboardResponse | null>(
    () =>
      boot.month
        ? getCache<LeaderboardResponse>(`leaderboard:${boot.month}`)?.data ??
          null
        : null
  );
  const [loading, setLoading] = useState(!boot.data);
  const [leaderboardLoading, setLeaderboardLoading] = useState(
    () =>
      !(boot.month
        ? getCache<LeaderboardResponse>(`leaderboard:${boot.month}`)?.data
        : null)
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOfflineNotice, setIsOfflineNotice] = useState(false);
  const [leaderboardError, setLeaderboardError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [cachedMonths, setCachedMonths] = useState<
    Record<string, MonthlyProgressAnalytics["days"]>
  >(() => (boot.data ? { [boot.data.month]: boot.data.days } : {}));
  const [analyticsByMonth, setAnalyticsByMonth] = useState<
    Record<string, AnalyticsApiResponse>
  >(() => (boot.data ? { [boot.data.month]: boot.data } : {}));
  const [storageHydrated, setStorageHydrated] = useState(false);

  const prefetchedRef = useRef<Set<string>>(new Set());
  const dataMonthRef = useRef<string>(boot.data?.month ?? "");
  const lbMonthRef = useRef<string>(
    boot.month && getCache<LeaderboardResponse>(`leaderboard:${boot.month}`)?.data
      ? boot.month
      : ""
  );

  useEffect(() => {
    dataMonthRef.current = data?.month ?? "";
  }, [data]);

  useEffect(() => {
    lbMonthRef.current = leaderboard?.month ?? "";
  }, [leaderboard]);

  useEffect(() => {
    if (isCacheFresh("campaign", 5 * 60_000)) return;
    let active = true;
    fetch("/api/campaign", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((c: CampaignSettings | null) => {
        if (active && c) {
          setCache("campaign", c);
          setCampaign(c);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  const prefetchMonth = useCallback(async (target: string) => {
    if (!target || prefetchedRef.current.has(target)) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    prefetchedRef.current.add(target);

    const existing = getCache<AnalyticsApiResponse>(`analytics:${target}`)?.data;
    if (existing) {
      setCachedMonths((prev) => ({ ...prev, [target]: existing.days }));
      setAnalyticsByMonth((prev) =>
        prev[target] ? prev : { ...prev, [target]: existing }
      );
      return;
    }

    try {
      const res = await fetch(`/api/analytics?month=${target}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as AnalyticsApiResponse;
      setCache(`analytics:${target}`, json);
      saveOfflineAnalyticsSnapshot(target, json, { updateLastMonth: false });
      setCachedMonths((prev) => ({ ...prev, [target]: json.days }));
      setAnalyticsByMonth((prev) => ({ ...prev, [json.month]: json }));
    } catch {
      // Best-effort prefetch
    }
  }, []);

  useEffect(() => {
    let active = true;
    const currentAmalMonth = getAmalDateString(new Date()).slice(0, 7);
    const targetMonth = boot.month || currentAmalMonth;
    const offlineNow =
      typeof navigator !== "undefined" && navigator.onLine === false;
    const snap = boot.data
      ? null
      : readOfflineAnalyticsSnapshot(targetMonth) ??
        (offlineNow ? readOfflineAnalyticsSnapshot() : null);
    const lbSnap = readOfflineLeaderboardSnapshot(
      snap?.data?.month || targetMonth
    );

    queueMicrotask(() => {
      if (!active) return;
      if (snap?.data) {
        setData(snap.data);
        setCachedMonths((prev) => ({
          ...prev,
          [snap.data.month]: snap.data.days,
        }));
        setAnalyticsByMonth((prev) => ({
          ...prev,
          [snap.data.month]: snap.data,
        }));
        setLoading(false);
      }
      setMonth((prev) => prev || snap?.data?.month || targetMonth);
      if (lbSnap?.data) {
        setLeaderboard((prev) => prev ?? lbSnap.data);
        setLeaderboardLoading(false);
      }
      setStorageHydrated(true);
    });

    return () => {
      active = false;
    };
  }, [boot.data, boot.month]);

  useEffect(() => {
    const handleOnline = () => setRetryCount((c) => c + 1);
    const handleOffline = () => setIsOfflineNotice(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!storageHydrated) return;

    const hasFreshAnalytics =
      Boolean(month) &&
      dataMonthRef.current === month &&
      isCacheFresh(`analytics:${month}`, 45_000);
    const hasFreshLeaderboard =
      Boolean(month) &&
      lbMonthRef.current === month &&
      isCacheFresh(`leaderboard:${month}`, 45_000);

    if (retryCount === 0 && hasFreshAnalytics && hasFreshLeaderboard) {
      return;
    }

    let active = true;

    function applyOfflineAnalyticsFallback(targetMonth: string): string {
      const snap = readOfflineAnalyticsSnapshot(targetMonth || undefined);
      if (snap) {
        setData(snap.data);
        setCachedMonths((prev) => ({
          ...prev,
          [snap.data.month]: snap.data.days,
        }));
        setAnalyticsByMonth((prev) => ({
          ...prev,
          [snap.data.month]: snap.data,
        }));
        if (snap.data.month && snap.data.month !== targetMonth) {
          setMonth(snap.data.month);
        }
        setIsOfflineNotice(true);
        setLoadError(null);
        return snap.data.month;
      }
      if (
        dataMonthRef.current &&
        (!targetMonth || dataMonthRef.current === targetMonth)
      ) {
        setIsOfflineNotice(true);
        setLoadError(null);
        return dataMonthRef.current;
      }
      setLoadError(bn.states.loadFailed);
      return targetMonth;
    }

    function applyOfflineLeaderboardFallback(targetMonth: string): void {
      const snap =
        readOfflineLeaderboardSnapshot(targetMonth || undefined) ??
        (!targetMonth ? readOfflineLeaderboardSnapshot() : null);
      if (snap) {
        setLeaderboard(snap.data);
        setLeaderboardError(false);
        return;
      }
      if (
        lbMonthRef.current &&
        (!targetMonth || lbMonthRef.current === targetMonth)
      ) {
        setLeaderboardError(false);
        return;
      }
      setLeaderboard(null);
      setLeaderboardError(true);
    }

    async function load() {
      setLoadError(null);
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
          setCachedMonths((prev) => ({ ...prev, [json.month]: json.days }));
          setAnalyticsByMonth((prev) => ({ ...prev, [json.month]: json }));
          setIsOfflineNotice(false);
          if (json.month && json.month !== month) setMonth(json.month);

          const curMonth = json.todayStr.slice(0, 7);
          const { minMonth } = getAllowedMonthRange(curMonth);
          const prevM = shiftMonthString(json.month, -1);
          if (prevM >= minMonth) {
            void prefetchMonth(prevM);
          }
          if (json.month !== curMonth) {
            void prefetchMonth(curMonth);
            const prevOfCur = shiftMonthString(curMonth, -1);
            if (prevOfCur >= minMonth) void prefetchMonth(prevOfCur);
          }
        }

        if (lbRes && lbRes.ok) {
          const lbJson = (await lbRes.json()) as LeaderboardResponse;
          if (active) {
            setCache(`leaderboard:${lbJson.month}`, lbJson);
            saveOfflineLeaderboardSnapshot(lbJson.month, lbJson);
            setLeaderboard(lbJson);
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
        if (active) {
          setLoading(false);
          setLeaderboardLoading(false);
        }
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [month, prefetchMonth, retryCount, storageHydrated]);

  const currentMonthStr = data?.todayStr ? data.todayStr.slice(0, 7) : "";
  const resolvedCurMonthData = useMemo(() => {
    if (!currentMonthStr) return data;
    if (data?.month === currentMonthStr) return data;
    return (
      analyticsByMonth[currentMonthStr] ??
      getCache<AnalyticsApiResponse>(`analytics:${currentMonthStr}`)?.data ??
      readOfflineAnalyticsSnapshot(currentMonthStr)?.data ??
      data
    );
  }, [currentMonthStr, data, analyticsByMonth]);

  const resolvedPrevMonth = useMemo(() => {
    const anchorMonth = resolvedCurMonthData?.month ?? data?.month;
    if (!anchorMonth) return null;
    const prevM = shiftMonthString(anchorMonth, -1);
    return (
      analyticsByMonth[prevM] ??
      getCache<AnalyticsApiResponse>(`analytics:${prevM}`)?.data ??
      readOfflineAnalyticsSnapshot(prevM)?.data ??
      null
    );
  }, [resolvedCurMonthData, data, analyticsByMonth]);

  const goToMonth = useCallback((next: string) => {
    const cached =
      getCache<AnalyticsApiResponse>(`analytics:${next}`)?.data ??
      readOfflineAnalyticsSnapshot(next)?.data;
    const cachedLb =
      getCache<LeaderboardResponse>(`leaderboard:${next}`)?.data ??
      readOfflineLeaderboardSnapshot(next)?.data ??
      null;

    setMonth(next);
    if (cachedLb) {
      setLeaderboard(cachedLb);
      setLeaderboardError(false);
      setLeaderboardLoading(false);
    } else {
      setLeaderboard(null);
      setLeaderboardError(false);
      setLeaderboardLoading(true);
    }
    if (cached) {
      setData(cached);
      setAnalyticsByMonth((prev) =>
        prev[cached.month] ? prev : { ...prev, [cached.month]: cached }
      );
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

  // Derive MalaWindow, MalaBeads & InsightStats cleanly
  const { malaWindow, malaBeads, insightStats } = useMemo(() => {
    const todayStr = data?.todayStr || getAmalDateString(clockNow);
    const phaseNow = getPhase(
      clockNow,
      calculateJashorePrayerTimes(todayStr)
    ).phase;

    const malaWin = getMalaWindow({
      todayStr,
      campaign: campaign?.startDate
        ? {
            campaignTitle: campaign.campaignTitle,
            campaignDays: campaign.campaignDays,
            startDate: campaign.startDate,
          }
        : null,
      joinDate: data?.joinDate ?? null,
    });

    const fajrByDate = new Map<string, MalaDayData>();
    if (data?.fajrHistory) {
      for (const [date, entry] of Object.entries(data.fajrHistory)) {
        fajrByDate.set(date, {
          date,
          status: entry.status,
          sunnah: entry.sunnah,
          jamat: entry.jamat,
          points: entry.points,
        });
      }
    }
    for (const [date, det] of Object.entries(data?.dayDetails ?? {})) {
      if (!fajrByDate.has(date)) {
        fajrByDate.set(date, {
          date,
          status: det.statuses.fajr,
          jamat: det.jamats?.fajr,
          points: det.fajrPoints ?? 0,
        });
      }
    }

    const beads = getMalaBeads(malaWin, fajrByDate, {
      todayStr,
      joinDate: data?.joinDate ?? null,
      phase: phaseNow,
      gender: data?.gender ?? "male",
    });

    // Insight days: combine current calendar month + prev month details + recentSevenDetails
    const insightDayMap = new Map<string, InsightDay>();
    const ingest = (
      details?: AnalyticsApiResponse["dayDetails"],
      dayList?: MonthlyProgressAnalytics["days"]
    ) => {
      for (const d of dayList ?? []) {
        const det = details?.[d.date];
        const logged = d.points > 0 || d.completedCount > 0;
        insightDayMap.set(d.date, {
          date: d.date,
          logged,
          statuses: det?.statuses ?? {
            fajr: d.fajrDone ? "ontime" : "pending",
            dhuhr: "pending",
            asr: "pending",
            maghrib: "pending",
            isha: "pending",
          },
          quran: Boolean(det?.extras?.quran_recitation),
        });
      }
    };
    ingest(resolvedPrevMonth?.dayDetails, resolvedPrevMonth?.days);
    ingest(resolvedCurMonthData?.dayDetails, resolvedCurMonthData?.days);
    for (const [d, det] of Object.entries(data?.recentSevenDetails ?? {})) {
      insightDayMap.set(d, {
        date: d,
        logged: det.points > 0 || det.completedCount > 0,
        statuses: det.statuses,
        quran: Boolean(det.extras.quran_recitation),
      });
    }

    const fajrJamatThis =
      resolvedCurMonthData?.waqtStats.find((w) => w.key === "fajr")?.jamatDays ?? 0;
    const fajrJamatPrev =
      resolvedPrevMonth?.waqtStats.find((w) => w.key === "fajr")?.jamatDays ?? 0;

    const stats: InsightStats = {
      todayStr,
      streak: data?.currentFajrStreak ?? 0,
      days: [...insightDayMap.values()],
      jamatThisMonth: fajrJamatThis,
      jamatLastMonth: fajrJamatPrev,
      loggedDaysLastMonth: resolvedPrevMonth?.loggedDaysCount ?? 0,
      firstActivityDate: data?.joinDate ?? null,
    };

    return { malaWindow: malaWin, malaBeads: beads, insightStats: stats };
  }, [data, campaign, resolvedCurMonthData, resolvedPrevMonth, clockNow]);

  if (loading && !data) {
    return (
      <div className="pb-2">
        <div className="mx-auto max-w-[640px] space-y-4 px-4 pt-5 lg:max-w-[1100px]">
          <div className="h-9 w-36 animate-pulse rounded-xl bg-[var(--surface)]" />
          <div className="h-12 animate-pulse rounded-full bg-[var(--surface)]" />
          <div className="h-[380px] animate-pulse rounded-[28px] bg-[var(--hero-900)]/20" />
          <div className="h-24 animate-pulse rounded-[20px] bg-[var(--surface)]" />
        </div>
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center px-4">
        <div className="pg-card max-w-md p-6 text-center">
          <p role="alert" className="text-[16px] font-semibold text-[var(--ink)]">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setRetryCount((c) => c + 1);
            }}
            className="rf-btn rf-btn-primary mt-4 w-full"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            {bn.states.retry}
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <ProgressScreenView
      analytics={data}
      monthNav={{
        month: data.month,
        canPrev: canGoPrev,
        canNext: canGoNext,
        loading,
        onPrev: () => canGoPrev && goToMonth(shiftMonthString(month, -1)),
        onNext: () => canGoNext && goToMonth(shiftMonthString(month, 1)),
        onRefresh: () => setRetryCount((c) => c + 1),
      }}
      malaWindow={malaWindow}
      malaBeads={malaBeads}
      insightStats={insightStats}
      cachedMonths={cachedMonths}
      leaderboard={leaderboard}
      leaderboardLoading={leaderboardLoading && !leaderboard}
      leaderboardError={leaderboardError}
      isOffline={isOfflineNotice}
      isStale={Boolean(loadError && data)}
      onRetryLeaderboard={() => {
        setLeaderboardError(false);
        setLeaderboardLoading(true);
        setRetryCount((c) => c + 1);
      }}
      onJumpToMonth={goToMonth}
    />
  );
}
