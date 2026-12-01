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
import { PrayerCardList } from "@/components/today/PrayerCardList";
import { CampaignAnnouncementBanner } from "@/components/today/CampaignAnnouncementBanner";
import {
  getCache,
  invalidatePrefix,
  setCache,
} from "@/lib/clientCache";
import {
  clearPendingLog,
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
  const [reloadNonce, setReloadNonce] = useState(0);
  const [savingState, setSavingState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  const pendingLogRef = useRef<DailyPrayerLog | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqByDateRef = useRef<Map<string, number>>(new Map());
  const userIdRef = useRef(userId);
  const latestLogRef = useRef<DailyPrayerLog>(log);
  const aliveRef = useRef(true);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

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
        setSavingState("saving");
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
            setSavingState("error");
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
          setSavingState("error");
        }
      }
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

  // Flush any debounced edits on unmount, tab switch, or page close, and retry
  // locally buffered logs when connectivity returns.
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
      const currentDate = latestLogRef.current.log_date;
      if (!currentDate) return;
      const unsynced = readPendingLog(userIdRef.current, currentDate);
      if (unsynced) {
        void persistLog(unsynced, userIdRef.current);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("online", handleOnline);

    return () => {
      aliveRef.current = false;
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("online", handleOnline);
      flushPendingSave();
    };
  }, [flushPendingSave, persistLog]);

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
          if (active && !getCache<DailyApiResponse>(`daily:${requestedDate}`)) {
            setLoadError("আজকের হিসাব লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।");
          }
          return;
        }

        const json = (await res.json()) as DailyApiResponse;
        if (!active) return;

        const loadedDate = json.log.log_date;
        const resolvedUserId = json.userId ?? userIdRef.current;

        if (json.todayStr) {
          setTodayStr(json.todayStr);
          setCache(META_KEY, json);
        }
        if (!selectedDate) setSelectedDate(loadedDate);
        setCache(`daily:${loadedDate}`, json);

        if (json.userId) setUserId(json.userId);
        if (typeof json.userName === "string") setUserName(json.userName);
        setGender(json.gender);

        // If an earlier offline/interrupted edit is buffered locally for this date,
        // keep it instead of overwriting with older server state and re-sync it now.
        const localDraft = readPendingLog(resolvedUserId, loadedDate);
        const pendingDate = pendingLogRef.current?.log_date;
        const seqNow = seqByDateRef.current.get(loadedDate) ?? 0;

        if (pendingDate === loadedDate || (seqAtStart >= 0 && seqNow !== seqAtStart)) {
          return;
        }

        if (localDraft) {
          latestLogRef.current = localDraft;
          setLog(localDraft);
          setWeekCounts({
            ...(json.weekCounts ?? {}),
            [loadedDate]: countCompletedWaqts(localDraft),
          });
          void persistLog(localDraft, resolvedUserId);
          return;
        }

        latestLogRef.current = json.log;
        setLog(json.log);
        setWeekCounts(json.weekCounts ?? {});
      } catch {
        if (active && !getCache<DailyApiResponse>(`daily:${requestedDate}`)) {
          setLoadError("নেটওয়ার্ক সমস্যার কারণে তথ্য লোড করা যায়নি।");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [selectedDate, reloadNonce, persistLog]);

  const handleSelectDate = useCallback(
    (date: string) => {
      if (!date || date === selectedDate) return;

      // Flush edits for the previous date before switching.
      flushPendingSave();
      setLoadError(null);

      const cached = getCache<DailyApiResponse>(`daily:${date}`)?.data;
      const localDraft = readPendingLog(userIdRef.current, date);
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
      } else {
        // Clear stale log while loading so another day's values can never be saved into this date.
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
      if (todayStr && base.log_date !== todayStr) return;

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
      setSavingState("saving");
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
  const isReadOnly = Boolean(todayStr && log.log_date && log.log_date !== todayStr);

  return (
    <div>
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

      {todayStr && (
        <div className="px-3 pt-3 sm:px-4">
          <CampaignAnnouncementBanner todayStr={todayStr} />
        </div>
      )}

      {loading ? (
        <div className="space-y-3 px-4 pt-4">
          <div className="mb-card h-80 animate-pulse bg-white/70 p-4" />
        </div>
      ) : loadError || !logMatchesSelection ? (
        <div className="px-4 pt-4">
          <div className="mb-card p-6 text-center">
            <p role="alert" className="text-sm font-bold text-[#1a241d]">
              {loadError ?? "তথ্য লোড করা যায়নি"}
            </p>
            <p className="mt-1 text-xs text-[#667068]">
              আপনার পূর্বের সংরক্ষিত হিসাব সুরক্ষিত রাখতে ডাটা পুনরায় লোড করুন।
            </p>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setReloadNonce((n) => n + 1);
              }}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0e5b3a] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0b492e]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              আবার লোড করুন
            </button>
          </div>
        </div>
      ) : (
        <PrayerCardList
          userId={userId}
          log={log}
          gender={gender}
          readOnly={isReadOnly}
          savingState={savingState}
          onChangeLog={handleChangeLog}
          onRetrySave={handleRetrySave}
        />
      )}
    </div>
  );
}
