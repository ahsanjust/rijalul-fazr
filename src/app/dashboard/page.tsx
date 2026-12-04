"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import {
  calculateDailyPoints,
  countCompletedWaqts,
  pointsToPercent,
} from "@/lib/scoring";
import { createEmptyPrayerLog, DailyPrayerLog, Gender } from "@/types/amal";
import { TodayHeader } from "@/components/today/TodayHeader";
import { LivePrayerClockBar } from "@/components/today/LivePrayerClockBar";
import { PrayerCardList } from "@/components/today/PrayerCardList";
import { CampaignAnnouncementBanner } from "@/components/today/CampaignAnnouncementBanner";
import {
  getCache,
  invalidatePrefix,
  setCache,
} from "@/lib/clientCache";
import { getAmalDateString } from "@/lib/prayerTimes";
import {
  readOfflineDailySnapshot,
  saveOfflineDailySnapshot,
} from "@/lib/offlineSnapshot";
import {
  clearPendingLog,
  listPendingLogs,
  readPendingLog,
  writePendingLog,
} from "@/lib/pendingLogs";

interface DailyApiResponse {
  userId?: string;
  todayStr?: string;
  log: DailyPrayerLog;
  gender: Gender;
  userName?: string;
  fajrGoalDays: number;
  weekCounts: Record<string, number>;
}

const META_KEY = "daily:meta";
const SAVE_DEBOUNCE_MS = 250;

const LOAD_ERROR_MESSAGE =
  "আজকের হিসাব লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।";

/** Returns the latest of the given YYYY-MM-DD strings ("" when all are empty). */
function pickLaterDate(...dates: string[]): string {
  let latest = "";
  for (const date of dates) {
    if (date && date > latest) latest = date;
  }
  return latest;
}

/** Treats a known-offline flag or `navigator.onLine === false` as offline. */
function isOfflineNow(flaggedOffline: boolean): boolean {
  if (flaggedOffline) return true;
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

export type DailyLogUpdater =
  | DailyPrayerLog
  | ((prev: DailyPrayerLog) => DailyPrayerLog);

export default function DashboardTodayPage() {
  const [boot] = useState(() => {
    const meta = getCache<DailyApiResponse>(META_KEY)?.data;
    const date = meta?.todayStr ?? "";
    const cached = date
      ? getCache<DailyApiResponse>(`daily:${date}`)?.data
      : undefined;
    return { date, cached };
  });

  const [todayStr, setTodayStr] = useState(boot.date);
  const [selectedDate, setSelectedDate] = useState(boot.date);
  const [userId, setUserId] = useState(
    () => boot.cached?.userId ?? "local"
  );
  const [log, setLog] = useState<DailyPrayerLog>(
    () => boot.cached?.log ?? createEmptyPrayerLog("")
  );
  const [gender, setGender] = useState<Gender>(
    () => boot.cached?.gender ?? "male"
  );
  const [userName, setUserName] = useState(
    () => boot.cached?.userName ?? ""
  );
  const [weekCounts, setWeekCounts] = useState<Record<string, number>>(
    () => boot.cached?.weekCounts ?? {}
  );
  const [loading, setLoading] = useState(!boot.cached);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [savingState, setSavingState] = useState<
    "idle" | "saving" | "saved" | "offline" | "error"
  >("idle");

  const pendingLogRef = useRef<DailyPrayerLog | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqByDateRef = useRef<Map<string, number>>(new Map());
  const userIdRef = useRef(userId);
  const latestLogRef = useRef<DailyPrayerLog>(log);
  const aliveRef = useRef(true);
  const offlineRef = useRef(false);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  const updateOffline = useCallback((value: boolean) => {
    offlineRef.current = value;
    setIsOffline(value);
  }, []);

  const persistLog = useCallback(
    async (logToSave: DailyPrayerLog, ownerId?: string) => {
      const targetDate = logToSave.log_date;
      if (!targetDate) return;

      const effectiveUserId = ownerId ?? userIdRef.current;
      const nextSeq = (seqByDateRef.current.get(targetDate) ?? 0) + 1;
      seqByDateRef.current.set(targetDate, nextSeq);

      // Keep a local draft until the server confirms persistence.
      writePendingLog(effectiveUserId, logToSave);
      if (aliveRef.current && latestLogRef.current.log_date === targetDate) {
        setSavingState(isOfflineNow(offlineRef.current) ? "offline" : "saving");
      }

      try {
        const res = await fetch("/api/prayer-logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(logToSave),
          keepalive: true,
        });

        const isLatestForDate =
          seqByDateRef.current.get(targetDate) === nextSeq;

        if (!res.ok) {
          if (res.status === 403) {
            clearPendingLog(effectiveUserId, targetDate);
            if (aliveRef.current) {
              setReloadNonce((n) => n + 1);
            }
            return;
          }
          if (
            aliveRef.current &&
            isLatestForDate &&
            latestLogRef.current.log_date === targetDate
          ) {
            setSavingState(
              isOfflineNow(offlineRef.current) ? "offline" : "error"
            );
          }
          return;
        }

        const json = (await res.json()) as { log?: DailyPrayerLog };

        if (isLatestForDate) {
          clearPendingLog(effectiveUserId, targetDate);
        }

        if (json.log && isLatestForDate) {
          const dateKey = `daily:${targetDate}`;
          const cached = getCache<DailyApiResponse>(dateKey)?.data;
          if (cached) {
            setCache(dateKey, {
              ...cached,
              log: json.log,
              weekCounts: {
                ...cached.weekCounts,
                [targetDate]: countCompletedWaqts(json.log),
              },
            });
          }
        }

        invalidatePrefix("analytics:");
        invalidatePrefix("leaderboard:");

        if (
          aliveRef.current &&
          isLatestForDate &&
          latestLogRef.current.log_date === targetDate
        ) {
          setSavingState("saved");
        }
      } catch {
        const isLatestForDate =
          seqByDateRef.current.get(targetDate) === nextSeq;
        if (
          aliveRef.current &&
          isLatestForDate &&
          latestLogRef.current.log_date === targetDate
        ) {
          setSavingState(
            isOfflineNow(offlineRef.current) ? "offline" : "error"
          );
        }
      }
    },
    []
  );

  /**
   * Hydrates the whole dashboard from local storage when the network fetch
   * fails, so a known user keeps a fully editable (not just read-only) day.
   */
  const applyOfflineFallback = useCallback(
    (requestedDate: string) => {
      const fallbackDate = requestedDate || getAmalDateString();
      const snapshot = readOfflineDailySnapshot(fallbackDate);
      const resolvedUserId = snapshot?.userId || userIdRef.current;
      const pendingDraft = readPendingLog(resolvedUserId, fallbackDate);
      const fallbackLog = pendingDraft ?? snapshot?.log;

      if (!fallbackLog) {
        if (!getCache<DailyApiResponse>(`daily:${requestedDate}`)) {
          setLoadError(LOAD_ERROR_MESSAGE);
        }
        return false;
      }

      const loadedDate = fallbackLog.log_date || fallbackDate;

      latestLogRef.current = fallbackLog;
      setLog(fallbackLog);
      setSelectedDate((prev) => prev || loadedDate);
      setTodayStr((prev) =>
        pickLaterDate(prev, snapshot?.todayStr ?? "", loadedDate)
      );
      if (resolvedUserId) {
        userIdRef.current = resolvedUserId;
        setUserId(resolvedUserId);
      }
      if (snapshot) {
        setGender(snapshot.gender);
        setUserName(snapshot.userName);
      }
      setWeekCounts((prev) => ({
        ...(snapshot?.weekCounts ?? prev),
        [loadedDate]: countCompletedWaqts(fallbackLog),
      }));
      setLoadError(null);
      setLoading(false);
      setSavingState("idle");
      return true;
    },
    []
  );

  const flushPendingSave = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingLogRef.current;
    if (!pending) return;
    pendingLogRef.current = null;
    void persistLog(pending);
  }, [persistLog]);

  // Flush any debounced edits on unmount, tab switch, or page close, and sync
  // every buffered draft once connectivity returns.
  useEffect(() => {
    aliveRef.current = true;

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushPendingSave();
      }
    };
    const handlePageHide = () => {
      flushPendingSave();
    };
    const handleOnline = () => {
      updateOffline(false);
      const drafts = listPendingLogs(userIdRef.current);
      for (const draft of drafts) {
        if (draft.log_date) {
          void persistLog(draft, userIdRef.current);
        }
      }
    };
    const handleOffline = () => {
      updateOffline(true);
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Detect a cold start that is already offline without a synchronous
    // setState inside the effect body (which would cascade renders).
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      queueMicrotask(() => {
        if (aliveRef.current) updateOffline(true);
      });
    }

    return () => {
      aliveRef.current = false;
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      flushPendingSave();
    };
  }, [flushPendingSave, persistLog, updateOffline]);

  useEffect(() => {
    let active = true;
    const requestedDate = selectedDate;
    const seqAtStart = requestedDate
      ? seqByDateRef.current.get(requestedDate) ?? 0
      : -1;

    async function load() {
      setLoadError(null);
      try {
        const query = requestedDate ? `?date=${requestedDate}` : "";
        const res = await fetch(`/api/prayer-logs${query}`, {
          cache: "no-store",
        });

        if (!res.ok) {
          if (!active) return;
          if (res.status === 403) {
            setLoadError(LOAD_ERROR_MESSAGE);
            return;
          }
          applyOfflineFallback(requestedDate);
          return;
        }

        const json = (await res.json()) as DailyApiResponse;
        if (!active) return;

        // A successful fetch is proof we are back online.
        updateOffline(false);

        const loadedDate = json.log.log_date;
        const resolvedUserId = json.userId ?? userIdRef.current;

        if (json.todayStr) {
          setTodayStr(json.todayStr);
          setCache(META_KEY, json);
        }
        if (!requestedDate) setSelectedDate(loadedDate);
        setCache(`daily:${loadedDate}`, json);

        if (json.userId) setUserId(json.userId);
        if (typeof json.userName === "string") setUserName(json.userName);
        setGender(json.gender);

        // If an earlier offline/interrupted edit is buffered locally for this
        // date, keep it instead of overwriting with older server state and
        // re-sync it now.
        const localDraft = readPendingLog(resolvedUserId, loadedDate);
        const pendingDate = pendingLogRef.current?.log_date;
        const seqNow = seqByDateRef.current.get(loadedDate) ?? 0;
        const keepLocalState =
          pendingDate === loadedDate || (seqAtStart >= 0 && seqNow !== seqAtStart);

        if (!keepLocalState) {
          if (localDraft) {
            latestLogRef.current = localDraft;
            setLog(localDraft);
            setWeekCounts({
              ...(json.weekCounts ?? {}),
              [loadedDate]: countCompletedWaqts(localDraft),
            });
            void persistLog(localDraft, resolvedUserId);
          } else {
            latestLogRef.current = json.log;
            setLog(json.log);
            setWeekCounts(json.weekCounts ?? {});
          }
        }

        saveOfflineDailySnapshot({
          userId: resolvedUserId,
          gender: json.gender,
          userName: json.userName ?? "",
          fajrGoalDays: json.fajrGoalDays,
          todayStr: json.todayStr || loadedDate,
          weekCounts: json.weekCounts ?? {},
          log:
            latestLogRef.current.log_date === loadedDate
              ? latestLogRef.current
              : json.log,
        });

        // Multi-date sync: flush drafts buffered for any other day too.
        for (const draft of listPendingLogs(resolvedUserId)) {
          if (draft.log_date && draft.log_date !== loadedDate) {
            void persistLog(draft, resolvedUserId);
          }
        }
      } catch {
        if (active) applyOfflineFallback(requestedDate);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [selectedDate, reloadNonce, persistLog, applyOfflineFallback, updateOffline]);

  const handleSelectDate = useCallback(
    (date: string) => {
      if (!date || date === selectedDate) return;

      // Flush edits for the previous date before switching.
      flushPendingSave();
      setLoadError(null);

      const cached = getCache<DailyApiResponse>(`daily:${date}`)?.data;
      const snapshot = readOfflineDailySnapshot(date);
      const resolvedUserId = snapshot?.userId || userIdRef.current;
      const localDraft = readPendingLog(resolvedUserId, date);
      setSelectedDate(date);

      if (localDraft) {
        latestLogRef.current = localDraft;
        setLog(localDraft);
        setWeekCounts((prev) => ({
          ...prev,
          [date]: countCompletedWaqts(localDraft),
        }));
        setLoading(false);
      } else if (cached) {
        latestLogRef.current = cached.log;
        setLog(cached.log);
        setGender(cached.gender);
        if (typeof cached.userName === "string") setUserName(cached.userName);
        setWeekCounts(cached.weekCounts ?? {});
        setLoading(false);
      } else if (snapshot) {
        // Offline day switch: fall back to the persisted snapshot for this
        // exact date (never another day's prayer statuses).
        latestLogRef.current = snapshot.log;
        setLog(snapshot.log);
        setGender(snapshot.gender);
        setUserName(snapshot.userName);
        setWeekCounts({
          ...snapshot.weekCounts,
          [date]: countCompletedWaqts(snapshot.log),
        });
        setLoading(false);
      } else {
        // Clear stale log while loading so another day's values can never be
        // saved into this date.
        const empty = createEmptyPrayerLog("");
        latestLogRef.current = empty;
        setLog(empty);
        setSavingState("idle");
        setLoading(true);
      }
    },
    [selectedDate, flushPendingSave]
  );

  const handleChangeLog = useCallback(
    (updater: DailyLogUpdater) => {
      const base = latestLogRef.current;
      if (!base.log_date) return;
      if (todayStr && base.log_date > todayStr) return;

      const updated = typeof updater === "function" ? updater(base) : updater;
      if (!updated.log_date) return;

      const nextPoints = calculateDailyPoints(updated, gender);
      const nextScore = pointsToPercent(nextPoints);
      const nextCompleted = countCompletedWaqts(updated);
      const optimistic: DailyPrayerLog = {
        ...updated,
        daily_points: nextPoints,
        daily_score: nextScore,
      };

      // Update synchronous ref immediately so back-to-back taps in the same
      // frame never clobber one another, plus write localStorage draft backup.
      latestLogRef.current = optimistic;
      writePendingLog(userIdRef.current, optimistic);
      setLog(optimistic);
      setWeekCounts((prev) => ({
        ...prev,
        [optimistic.log_date]: nextCompleted,
      }));
      setSavingState(isOfflineNow(offlineRef.current) ? "offline" : "saving");
      pendingLogRef.current = optimistic;

      const dateKey = `daily:${optimistic.log_date}`;
      const cached = getCache<DailyApiResponse>(dateKey)?.data;
      if (cached) {
        setCache(dateKey, {
          ...cached,
          log: optimistic,
          weekCounts: {
            ...cached.weekCounts,
            [optimistic.log_date]: nextCompleted,
          },
        });
      }

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        flushPendingSave();
      }, SAVE_DEBOUNCE_MS);
    },
    [flushPendingSave, gender, todayStr]
  );

  const handleRetrySave = useCallback(() => {
    const current = pendingLogRef.current ?? latestLogRef.current;
    if (!current.log_date) return;
    pendingLogRef.current = null;
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    void persistLog(current, userIdRef.current);
  }, [persistLog]);

  const completedCount = countCompletedWaqts(log);
  const dailyPoints = calculateDailyPoints(log, gender);
  const dailyScore = pointsToPercent(dailyPoints);
  const logMatchesSelection =
    Boolean(log.log_date) && (!selectedDate || log.log_date === selectedDate);
  const isReadOnly = Boolean(todayStr && log.log_date && log.log_date > todayStr);

  return (
    <div className="px-4 sm:px-8">
      <TodayHeader
        todayStr={todayStr}
        selectedDate={selectedDate}
        onSelectDate={handleSelectDate}
        completedCount={completedCount}
        dailyPoints={dailyPoints}
        dailyScore={dailyScore}
        weekCounts={weekCounts}
        userName={userName}
      />

      {loading ? (
        <div className="space-y-4 pt-8">
          <div className="h-24 animate-pulse border-t border-border" />
          <div className="h-64 animate-pulse border-t border-border" />
        </div>
      ) : loadError || !logMatchesSelection ? (
        <div className="surface mt-8 p-6 text-center">
          <p role="alert" className="text-base font-semibold text-text">
            {loadError ?? "তথ্য লোড করা যায়নি"}
          </p>
          <p className="mt-1.5 text-sm text-muted">
            আপনার পূর্বের সংরক্ষিত হিসাব সুরক্ষিত রাখতে ডাটা পুনরায় লোড করুন।
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadNonce((n) => n + 1);
            }}
            className="button button-primary mt-4"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            আবার লোড করুন
          </button>
        </div>
      ) : (
        <PrayerCardList
          userId={userId}
          log={log}
          gender={gender}
          readOnly={isReadOnly}
          isOffline={isOffline}
          savingState={savingState}
          onChangeLog={handleChangeLog}
          onRetrySave={handleRetrySave}
          railClock={<LivePrayerClockBar />}
          railBanner={
            todayStr ? <CampaignAnnouncementBanner todayStr={todayStr} /> : null
          }
        />
      )}
    </div>
  );
}
