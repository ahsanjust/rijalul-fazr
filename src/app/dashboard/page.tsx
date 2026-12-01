"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  calculateDailyPoints,
  countCompletedWaqts,
  pointsToPercent,
} from "@/lib/scoring";
import { createEmptyPrayerLog, DailyPrayerLog, Gender } from "@/types/amal";
import { TodayHeader } from "@/components/today/TodayHeader";
import { PrayerCardList } from "@/components/today/PrayerCardList";
import {
  getCache,
  invalidatePrefix,
  setCache,
} from "@/lib/clientCache";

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
  const [savingState, setSavingState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  const pendingLogRef = useRef<DailyPrayerLog | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveSeqRef = useRef(0);
  const aliveRef = useRef(true);

  const persistLog = useCallback(async (logToSave: DailyPrayerLog) => {
    const seq = saveSeqRef.current + 1;
    saveSeqRef.current = seq;

    if (aliveRef.current) setSavingState("saving");

    try {
      const res = await fetch("/api/prayer-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(logToSave),
        keepalive: true,
      });

      if (!res.ok) {
        if (aliveRef.current && seq === saveSeqRef.current) {
          setSavingState("error");
        }
        return;
      }

      const json = (await res.json()) as { log?: DailyPrayerLog };
      if (seq !== saveSeqRef.current) return; // a newer save won the race

      if (json.log) {
        const dateKey = `daily:${logToSave.log_date}`;
        const cached = getCache<DailyApiResponse>(dateKey)?.data;
        if (cached) {
          setCache(dateKey, {
            ...cached,
            log: json.log,
            weekCounts: {
              ...cached.weekCounts,
              [logToSave.log_date]: countCompletedWaqts(json.log),
            },
          });
        }
      }

      invalidatePrefix("analytics:");
      if (aliveRef.current) setSavingState("saved");
    } catch {
      if (aliveRef.current && seq === saveSeqRef.current) {
        setSavingState("error");
      }
    }
  }, []);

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

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      // Flush any debounced tap so leaving the tab never loses a change.
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const pending = pendingLogRef.current;
      pendingLogRef.current = null;
      if (pending) void persistLog(pending);
    };
  }, [persistLog]);

  useEffect(() => {
    let active = true;

    const seqAtStart = saveSeqRef.current;

    async function load() {
      try {
        const query = selectedDate ? `?date=${selectedDate}` : "";
        const res = await fetch(`/api/prayer-logs${query}`, {
          cache: "no-store",
        });
        if (!res.ok) return;

        const json = (await res.json()) as DailyApiResponse;
        if (!active) return;

        if (json.todayStr) {
          setTodayStr(json.todayStr);
          setCache(META_KEY, json);
        }
        if (!selectedDate) setSelectedDate(json.log.log_date);
        setCache(`daily:${json.log.log_date}`, json);

        // Never clobber an optimistic edit: skip when a save is queued for this
        // date, or when one started/finished while this request was in flight.
        const pendingDate = pendingLogRef.current?.log_date;
        if (pendingDate === json.log.log_date) return;
        if (seqAtStart !== saveSeqRef.current) return;

        setLog(json.log);
        setGender(json.gender);
        if (typeof json.userName === "string") setUserName(json.userName);
        if (json.userId) setUserId(json.userId);
        setWeekCounts(json.weekCounts ?? {});
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, [selectedDate]);

  const handleSelectDate = useCallback(
    (date: string) => {
      if (!date || date === selectedDate) return;

      // Make sure edits on the previous date are on their way to the server.
      flushPendingSave();

      const cached = getCache<DailyApiResponse>(`daily:${date}`)?.data;
      setSelectedDate(date);

      if (cached) {
        setLog(cached.log);
        setGender(cached.gender);
        if (typeof cached.userName === "string") setUserName(cached.userName);
        setWeekCounts(cached.weekCounts ?? {});
        setLoading(false);
      } else {
        setLoading(true);
      }
    },
    [selectedDate, flushPendingSave]
  );

  const handleChangeLog = useCallback(
    (updated: DailyPrayerLog) => {
      const nextPoints = calculateDailyPoints(updated, gender);
      const nextScore = pointsToPercent(nextPoints);
      const nextCompleted = countCompletedWaqts(updated);
      const optimistic: DailyPrayerLog = {
        ...updated,
        daily_points: nextPoints,
        daily_score: nextScore,
      };

      // Optimistic paint first — taps must feel instant.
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

      // Coalesce rapid taps into one request.
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        flushPendingSave();
      }, SAVE_DEBOUNCE_MS);
    },
    [flushPendingSave, gender]
  );

  const completedCount = countCompletedWaqts(log);
  const dailyPoints = calculateDailyPoints(log, gender);
  const dailyScore = pointsToPercent(dailyPoints);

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

      {loading ? (
        <div className="space-y-3 px-4 pt-4">
          <div className="mb-card h-80 animate-pulse bg-white/70 p-4" />
        </div>
      ) : (
        <PrayerCardList
          userId={userId}
          log={log}
          gender={gender}
          savingState={savingState}
          onChangeLog={handleChangeLog}
        />
      )}
    </div>
  );
}
