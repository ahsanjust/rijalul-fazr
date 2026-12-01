"use client";

import { useCallback, useEffect, useState } from "react";
import { calculatePrayerScore, countCompletedWaqts } from "@/lib/scoring";
import { createEmptyPrayerLog, DailyPrayerLog, Gender } from "@/types/amal";
import { TodayHeader } from "@/components/today/TodayHeader";
import { PrayerCardList } from "@/components/today/PrayerCardList";

interface DailyApiResponse {
  todayStr?: string;
  log: DailyPrayerLog;
  gender: Gender;
  fajrGoalDays: number;
  weekCounts: Record<string, number>;
}

export default function DashboardTodayPage() {
  const [todayStr, setTodayStr] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [log, setLog] = useState<DailyPrayerLog>(() =>
    createEmptyPrayerLog("")
  );
  const [gender, setGender] = useState<Gender>("male");
  const [weekCounts, setWeekCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [savingState, setSavingState] = useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const query = selectedDate ? `?date=${selectedDate}` : "";
        const res = await fetch(`/api/prayer-logs${query}`, {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as DailyApiResponse;
        if (!active) return;
        if (json.todayStr) setTodayStr(json.todayStr);
        if (!selectedDate) setSelectedDate(json.log.log_date);
        setLog(json.log);
        setGender(json.gender);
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

  const handleChangeLog = useCallback(
    async (updated: DailyPrayerLog) => {
      const nextScore = calculatePrayerScore(updated);
      const nextCompleted = countCompletedWaqts(updated);
      const optimistic: DailyPrayerLog = {
        ...updated,
        daily_score: nextScore,
      };

      setLog(optimistic);
      setWeekCounts((prev) => ({
        ...prev,
        [optimistic.log_date]: nextCompleted,
      }));
      setSavingState("saving");

      try {
        const res = await fetch("/api/prayer-logs", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(optimistic),
        });
        if (!res.ok) {
          setSavingState("error");
          return;
        }
        const saved = (await res.json()) as { log: DailyPrayerLog };
        if (saved.log) {
          setLog(saved.log);
        }
        setSavingState("saved");
      } catch {
        setSavingState("error");
      }
    },
    []
  );

  const completedCount = countCompletedWaqts(log);
  const dailyScore = calculatePrayerScore(log);

  return (
    <div>
      <TodayHeader
        todayStr={todayStr}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        completedCount={completedCount}
        dailyScore={dailyScore}
        weekCounts={weekCounts}
      />

      {loading ? (
        <div className="space-y-3 px-4 pt-4">
          <div className="mb-card h-80 animate-pulse bg-white/70 p-4" />
        </div>
      ) : (
        <PrayerCardList
          log={log}
          gender={gender}
          savingState={savingState}
          onChangeLog={handleChangeLog}
        />
      )}
    </div>
  );
}
