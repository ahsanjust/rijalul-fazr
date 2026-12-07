"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  DEFAULT_PRAYER_REGION,
  readSavedPrayerRegion,
  subscribePrayerRegion,
  type PrayerRegion,
} from "@/lib/prayerRegions";
import {
  calculatePrayerTimesForLocation,
  type DailyPrayerSchedule,
} from "@/lib/prayerTimes";

export type PrayerScheduleSource = "aladhan" | "fallback";

export interface MonthlyPrayerCacheEntry {
  source: "aladhan";
  timezone: string;
  month: string;
  days: Record<string, DailyPrayerSchedule>;
  fetchedAt: number;
}

const MONTH_STORAGE_PREFIX = "rf_aladhan_month_v1:";
const CACHE_TTL_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const memoryMonths = new Map<string, MonthlyPrayerCacheEntry>();
const inflightMonths = new Map<string, Promise<MonthlyPrayerCacheEntry | null>>();

function getMonthCacheKey(region: PrayerRegion, month: string): string {
  return `${MONTH_STORAGE_PREFIX}${region.lat.toFixed(3)}:${region.lng.toFixed(3)}:${month}`;
}

function readCachedMonth(
  region: PrayerRegion,
  month: string
): MonthlyPrayerCacheEntry | null {
  const key = getMonthCacheKey(region, month);
  const mem = memoryMonths.get(key);
  if (mem && Date.now() - mem.fetchedAt < CACHE_TTL_MS) {
    return mem;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<MonthlyPrayerCacheEntry> | null;
    if (
      !parsed ||
      parsed.source !== "aladhan" ||
      !parsed.days ||
      typeof parsed.fetchedAt !== "number" ||
      Date.now() - parsed.fetchedAt >= CACHE_TTL_MS
    ) {
      return null;
    }
    const entry: MonthlyPrayerCacheEntry = {
      source: "aladhan",
      timezone: parsed.timezone || region.timezone || "Asia/Dhaka",
      month: parsed.month || month,
      days: parsed.days,
      fetchedAt: parsed.fetchedAt,
    };
    memoryMonths.set(key, entry);
    return entry;
  } catch {
    return null;
  }
}

function writeCachedMonth(
  region: PrayerRegion,
  month: string,
  entry: MonthlyPrayerCacheEntry
): void {
  const key = getMonthCacheKey(region, month);
  memoryMonths.set(key, entry);
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(entry));
  } catch {
    // Ignore storage quota / privacy-mode errors.
  }
}

async function fetchMonthSchedule(
  region: PrayerRegion,
  month: string
): Promise<MonthlyPrayerCacheEntry | null> {
  const existing = readCachedMonth(region, month);
  if (existing) return existing;

  const key = getMonthCacheKey(region, month);
  const pending = inflightMonths.get(key);
  if (pending) return pending;

  const promise = (async () => {
    try {
      const url = `/api/prayer-times?month=${encodeURIComponent(month)}&lat=${encodeURIComponent(String(region.lat))}&lng=${encodeURIComponent(String(region.lng))}`;
      const res = await fetch(url, { cache: "default" });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        source?: string;
        timezone?: string;
        month?: string;
        days?: Record<string, DailyPrayerSchedule>;
      };
      if (data.source !== "aladhan" || !data.days) return null;
      const entry: MonthlyPrayerCacheEntry = {
        source: "aladhan",
        timezone: data.timezone || region.timezone || "Asia/Dhaka",
        month: data.month || month,
        days: data.days,
        fetchedAt: Date.now(),
      };
      writeCachedMonth(region, month, entry);
      return entry;
    } catch {
      return null;
    } finally {
      inflightMonths.delete(key);
    }
  })();

  inflightMonths.set(key, promise);
  return promise;
}

export function getRegionDaySchedule(
  region: PrayerRegion,
  dateStr: string
): {
  schedule: DailyPrayerSchedule;
  source: PrayerScheduleSource;
  timezone: string;
} {
  const month = dateStr.slice(0, 7);
  if (/^\d{4}-\d{2}$/.test(month)) {
    const cached = readCachedMonth(region, month);
    const day = cached?.days[dateStr];
    if (day) {
      return {
        schedule: day,
        source: "aladhan",
        timezone: cached.timezone || region.timezone || "Asia/Dhaka",
      };
    }
  }
  return {
    schedule: calculatePrayerTimesForLocation(dateStr, {
      lat: region.lat,
      lng: region.lng,
      timezoneHours: region.timezoneHours,
    }),
    source: "fallback",
    timezone: region.timezone || "Asia/Dhaka",
  };
}

export function usePrayerRegion(): PrayerRegion {
  return useSyncExternalStore(
    subscribePrayerRegion,
    readSavedPrayerRegion,
    () => DEFAULT_PRAYER_REGION
  );
}

export function useRegionPrayerSchedules(datesNeeded: readonly string[]) {
  const region = usePrayerRegion();
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(false);

  const monthsKey = useMemo(() => {
    const uniq = new Set<string>();
    for (const d of datesNeeded) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
        uniq.add(d.slice(0, 7));
      }
    }
    return Array.from(uniq).sort().join(",");
  }, [datesNeeded]);

  useEffect(() => {
    const months = monthsKey ? monthsKey.split(",") : [];
    const missing = months.filter((m) => !readCachedMonth(region, m));
    if (missing.length === 0) return;

    let active = true;
    queueMicrotask(() => {
      if (active) setLoading(true);
    });

    void Promise.all(missing.map((m) => fetchMonthSchedule(region, m))).then(
      (results) => {
        if (!active) return;
        setLoading(false);
        if (results.some(Boolean)) {
          setRevision((r) => r + 1);
        }
      }
    );

    return () => {
      active = false;
    };
  }, [region, monthsKey]);

  const getSchedule = useCallback(
    (dateStr: string) => {
      void revision;
      return getRegionDaySchedule(region, dateStr);
    },
    [region, revision]
  );

  const primaryDate = datesNeeded[0] ?? "";
  const primary = useMemo(
    () =>
      primaryDate
        ? getSchedule(primaryDate)
        : {
            schedule: calculatePrayerTimesForLocation("2026-12-01", {
              lat: region.lat,
              lng: region.lng,
              timezoneHours: region.timezoneHours,
            }),
            source: "fallback" as PrayerScheduleSource,
            timezone: region.timezone || "Asia/Dhaka",
          },
    [primaryDate, getSchedule, region]
  );

  return {
    region,
    timezone: primary.timezone,
    source: primary.source,
    loading,
    getSchedule,
  };
}
