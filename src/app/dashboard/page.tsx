"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { RefreshCw } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { NotificationBell } from "@/components/NotificationBell";
import { NowCard, NowHero } from "@/components/today/NowCard";
import { SealedSummaryCard } from "@/components/today/SealedSummaryCard";
import { TodayAppBar, TodayMobileDateChip } from "@/components/today/TodayAppBar";
import { TodayDesktopTopBar } from "@/components/today/TodayDesktopTopBar";
import { TodayScreenView } from "@/components/today/TodayScreenView";
import { TodaySkyBackdrop } from "@/components/today/TodaySky";
import type { TodayToastModel } from "@/components/today/TodayToast";
import {
  getDefaultExpandedWaqt,
  type WaqtListHandle,
  type WaqtListItem,
} from "@/components/today/WaqtList";
import type { WaqtTiming } from "@/components/today/WaqtRow";
import { MORNING_EVENING_DUA_PDF_URL } from "@/data/adhkarSets";
import type { SurahKey } from "@/data/surahs";

const ScoringGuideModal = dynamic(
  () =>
    import("@/components/ScoringGuideModal").then((m) => m.ScoringGuideModal),
  { ssr: false }
);
const AllReadersSheet = dynamic(
  () =>
    import("@/components/today/AllReadersSheet").then((m) => m.AllReadersSheet),
  { ssr: false }
);
const CustomAmalDialog = dynamic(
  () =>
    import("@/components/today/CustomAmalDialog").then(
      (m) => m.CustomAmalDialog
    ),
  { ssr: false }
);
const SurahReaderModal = dynamic(
  () =>
    import("@/components/today/SurahReaderModal").then(
      (m) => m.SurahReaderModal
    ),
  { ssr: false }
);
const TodayDatePickerDialog = dynamic(
  () =>
    import("@/components/today/TodayDatePickerDialog").then(
      (m) => m.TodayDatePickerDialog
    ),
  { ssr: false }
);
const RegionPickerModal = dynamic(
  () =>
    import("@/components/today/RegionPickerModal").then(
      (m) => m.RegionPickerModal
    ),
  { ssr: false }
);
import {
  calculateCampaignDayProgress,
  DEFAULT_CAMPAIGN_DAYS,
  DEFAULT_CAMPAIGN_TITLE,
} from "@/lib/campaign";
import {
  getCache,
  invalidatePrefix,
  isCacheFresh,
  setCache,
} from "@/lib/clientCache";
import {
  addCustomAmal,
  readCustomAmalChecks,
  readCustomAmals,
  removeCustomAmal,
  subscribeCustomAmals,
  toggleCustomAmalCheck,
  type CustomAmalCheckMap,
  type CustomAmalItem,
} from "@/lib/customAmals";
import { bn } from "@/lib/i18n/todayBn";
import type { ReaderKind } from "@/lib/i18n/todayBn.part2";
import {
  hasCachedOfflineDailyDay,
  readOfflineDailySnapshot,
  saveOfflineDailySnapshot,
} from "@/lib/offlineSnapshot";
import {
  clearPendingLog,
  listPendingLogs,
  readPendingLog,
  writePendingLog,
} from "@/lib/pendingLogs";
import { getDayTimeline, getPhase } from "@/lib/prayerPhase";
import { isCapacitorNative } from "@/lib/capacitorClient";
import {
  usePrayerRegion,
  useRegionPrayerSchedules,
} from "@/lib/prayerScheduleClient";
import {
  formatMinutesToBangla,
  getActiveForbiddenTimeInfo,
  getAmalDateString,
  getClockInTimezone,
  getForbiddenPrayerTimes,
  shiftDateYmd,
} from "@/lib/prayerTimes";
import {
  calculateDailyPoints,
  calculateWaqtPoints,
  countCompletedWaqts,
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getJamatField,
  getSevenDayStrip,
  getStatusField,
  getSunnahField,
  hasAnyNaflDone,
  pointsToPercent,
} from "@/lib/scoring";
import {
  getQuickLogPatch,
  getQuickLogPoints,
  getWaqtLogState,
  type WaqtLogState,
} from "@/lib/todayPoints";
import {
  createEmptyPrayerLog,
  type CampaignSettings,
  type DailyPrayerLog,
  type Gender,
  type NaflDetailKey,
  type PrayerName,
  type PrayerStatus,
} from "@/types/amal";

interface DailyApiResponse {
  userId?: string;
  todayStr?: string;
  log: DailyPrayerLog;
  gender: Gender;
  userName?: string;
  fajrGoalDays: number;
  campaign?: CampaignSettings;
  weekCounts: Record<string, number>;
}

const META_KEY = "daily:meta";
const SAVE_DEBOUNCE_MS = 300;
const WAQT_ORDER: PrayerName[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
const SSR_SAFE_NOW = new Date("2026-12-06T06:00:00.000Z");

const LOAD_ERROR_MESSAGE =
  "আজকের হিসাব লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।";

function pickLaterDate(...dates: string[]): string {
  let latest = "";
  for (const date of dates) {
    if (date && date > latest) latest = date;
  }
  return latest;
}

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
    const rawDate = meta?.todayStr ?? "";
    const date = rawDate && rawDate >= getAmalDateString() ? rawDate : "";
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

  // Live 1-second clock for phase, DayArc, and countdown (pauses when tab hidden).
  const [now, setNow] = useState<Date>(SSR_SAFE_NOW);
  const [clockReady, setClockReady] = useState(false);
  const [newDayTarget, setNewDayTarget] = useState<string | null>(null);

  // UI overlays & sheets
  const [expandedWaqt, setExpandedWaqt] = useState<PrayerName | null>(null);
  const [naflOpen, setNaflOpen] = useState(false);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [regionPickerOpen, setRegionPickerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeSurah, setActiveSurah] = useState<SurahKey | null>(null);
  const [allReadersOpen, setAllReadersOpen] = useState(false);
  const [customModal, setCustomModal] = useState<
    | { mode: "add" }
    | { mode: "edit"; id: string; title: string }
    | null
  >(null);

  // Campaign strip (populated from /api/prayer-logs or cached meta)
  const [campaign, setCampaign] = useState<CampaignSettings | null>(
    () => getCache<DailyApiResponse>(META_KEY)?.data?.campaign ?? null
  );

  // Custom amals (localStorage)
  const [customAmals, setCustomAmals] = useState<CustomAmalItem[]>([]);
  const [customChecks, setCustomChecks] = useState<CustomAmalCheckMap>({});

  // Toast & 1-level quick-log Undo
  const [toast, setToast] = useState<TodayToastModel | null>(null);
  const offlineToastShownRef = useRef(false);
  const undoRef = useRef<{
    prayer: PrayerName;
    prevPatch: Partial<DailyPrayerLog>;
  } | null>(null);

  const waqtListRef = useRef<WaqtListHandle>(null);
  const pendingLogRef = useRef<DailyPrayerLog | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const seqByDateRef = useRef<Map<string, number>>(new Map());
  const userIdRef = useRef(userId);
  const latestLogRef = useRef<DailyPrayerLog>(log);
  const aliveRef = useRef(true);
  const offlineRef = useRef(false);
  const prevPhaseRef = useRef<string | null>(null);
  const deferInitialLoadRef = useRef(false);
  const skipNextLoadForDateRef = useRef<string | null>(null);
  const urlDateAppliedRef = useRef(false);
  const notifiedNewDayRef = useRef<string | null>(null);
  const weekCountsRef = useRef(weekCounts);
  const todayStrRef = useRef(todayStr);
  const genderRef = useRef(gender);
  const userNameRef = useRef(userName);
  const fajrGoalDaysRef = useRef(
    campaign?.campaignDays ?? boot.cached?.fajrGoalDays ?? DEFAULT_CAMPAIGN_DAYS
  );

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    weekCountsRef.current = weekCounts;
  }, [weekCounts]);

  useEffect(() => {
    todayStrRef.current = todayStr;
  }, [todayStr]);

  useEffect(() => {
    genderRef.current = gender;
  }, [gender]);

  useEffect(() => {
    userNameRef.current = userName;
  }, [userName]);

  useEffect(() => {
    if (campaign?.campaignDays) {
      fajrGoalDaysRef.current = campaign.campaignDays;
    }
  }, [campaign]);

  const updateOffline = useCallback((value: boolean) => {
    offlineRef.current = value;
    setIsOffline(value);
    if (value && !offlineToastShownRef.current) {
      offlineToastShownRef.current = true;
      setToast({
        kind: "info",
        id: `offline-${Date.now()}`,
        message: bn.errors.offline,
      });
    }
  }, []);

  // Cold-start instant boot from localStorage snapshot so returning users paint immediately without waiting for network.
  useEffect(() => {
    if (boot.cached || typeof window === "undefined") return;

    const paramDate = new URLSearchParams(window.location.search).get("date");
    const validParamDate =
      paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate) && paramDate >= "2020-01-01"
        ? paramDate
        : "";
    if (validParamDate) urlDateAppliedRef.current = true;
    const activeAmalDate = getAmalDateString();
    const targetDate = validParamDate || activeAmalDate;
    const snapshot = readOfflineDailySnapshot(targetDate);
    if (!snapshot || (!snapshot.userId && !snapshot.todayStr)) return;

    const latestToday = pickLaterDate(snapshot.todayStr, activeAmalDate);
    if (validParamDate && latestToday && validParamDate > latestToday) return;
    if (
      validParamDate &&
      validParamDate < activeAmalDate &&
      !readPendingLog(snapshot.userId || "local", validParamDate) &&
      !hasCachedOfflineDailyDay(validParamDate)
    ) {
      return;
    }

    const resolvedDate = validParamDate || latestToday;
    const resolvedSnapshot =
      resolvedDate === targetDate
        ? snapshot
        : (readOfflineDailySnapshot(resolvedDate) ?? snapshot);

    const resolvedUserId = resolvedSnapshot.userId || "local";
    const pendingDraft = readPendingLog(resolvedUserId, resolvedDate);
    const hydratedLog = pendingDraft ?? resolvedSnapshot.log;
    if (!hydratedLog.log_date) return;

    let active = true;
    deferInitialLoadRef.current = true;
    queueMicrotask(() => {
      if (!active) return;
      latestLogRef.current = hydratedLog;
      userIdRef.current = resolvedUserId;
      todayStrRef.current = latestToday;
      genderRef.current = resolvedSnapshot.gender;
      userNameRef.current = resolvedSnapshot.userName;
      fajrGoalDaysRef.current = resolvedSnapshot.fajrGoalDays;
      const nextCounts = {
        ...resolvedSnapshot.weekCounts,
        [resolvedDate]: countCompletedWaqts(hydratedLog),
      };
      weekCountsRef.current = nextCounts;
      setLog(hydratedLog);
      setTodayStr((prev) => pickLaterDate(prev, latestToday, resolvedDate));
      setSelectedDate(resolvedDate);
      setUserId(resolvedUserId);
      setGender(resolvedSnapshot.gender);
      setUserName(resolvedSnapshot.userName);
      setWeekCounts(nextCounts);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [boot.cached]);

  // Subscribe to custom amals for current user & selectedDate
  useEffect(() => {
    const syncCustom = () => {
      setCustomAmals(readCustomAmals(userId));
      setCustomChecks(readCustomAmalChecks(userId, selectedDate || todayStr));
    };
    syncCustom();
    return subscribeCustomAmals(syncCustom);
  }, [userId, selectedDate, todayStr]);

  // Single 1-second timer for phase + countdown + Fajr rollover detection
  useEffect(() => {
    let intervalId: number | null = null;
    const tick = () => {
      const current = new Date();
      setNow(current);
      setClockReady(true);
      if (todayStr) {
        const currentAmal = getAmalDateString(current);
        if (currentAmal > todayStr) {
          setNewDayTarget((prev) => (prev === currentAmal ? prev : currentAmal));
          if (notifiedNewDayRef.current !== currentAmal) {
            notifiedNewDayRef.current = currentAmal;
            setToast({ kind: "newDay", id: `newday-${currentAmal}` });
          }
        }
      }
    };

    const startTimer = () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      if (document.visibilityState === "visible") {
        intervalId = window.setInterval(tick, 1000);
      }
    };

    const handleVis = () => {
      if (document.visibilityState === "visible") {
        tick();
        queueMicrotask(tick);
    startTimer();
      } else if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    queueMicrotask(tick);
    startTimer();
    document.addEventListener("visibilitychange", handleVis);
    return () => {
      if (intervalId !== null) window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVis);
    };
  }, [todayStr]);

  const persistLog = useCallback(
    async (logToSave: DailyPrayerLog, ownerId?: string) => {
      const targetDate = logToSave.log_date;
      if (!targetDate) return;

      const effectiveUserId = ownerId ?? userIdRef.current;
      const nextSeq = (seqByDateRef.current.get(targetDate) ?? 0) + 1;
      seqByDateRef.current.set(targetDate, nextSeq);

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
            if (aliveRef.current) setReloadNonce((n) => n + 1);
            return;
          }
          if (
            aliveRef.current &&
            isLatestForDate &&
            latestLogRef.current.log_date === targetDate
          ) {
            const off = isOfflineNow(offlineRef.current);
            setSavingState(off ? "offline" : "error");
            if (!off) setToast({ kind: "error", id: `err-${Date.now()}` });
          }
          return;
        }

        const json = (await res.json()) as { log?: DailyPrayerLog };

        if (isLatestForDate) {
          clearPendingLog(effectiveUserId, targetDate);
        }

        if (json.log && isLatestForDate) {
          const updatedCounts = {
            ...weekCountsRef.current,
            [targetDate]: countCompletedWaqts(json.log),
          };
          weekCountsRef.current = updatedCounts;
          const dateKey = `daily:${targetDate}`;
          const cached = getCache<DailyApiResponse>(dateKey)?.data;
          if (cached) {
            setCache(dateKey, {
              ...cached,
              log: json.log,
              weekCounts: updatedCounts,
            });
          }

          const hasQueuedEdit = pendingLogRef.current?.log_date === targetDate;
          if (!hasQueuedEdit) {
            if (aliveRef.current && latestLogRef.current.log_date === targetDate) {
              latestLogRef.current = json.log;
              setLog(json.log);
              setWeekCounts(updatedCounts);
            }
            saveOfflineDailySnapshot({
              userId: effectiveUserId,
              gender: genderRef.current,
              userName: userNameRef.current,
              fajrGoalDays: fajrGoalDaysRef.current,
              todayStr: todayStrRef.current || targetDate,
              weekCounts: updatedCounts,
              log: json.log,
            });
          }
        }

        invalidatePrefix("analytics:");
        invalidatePrefix("leaderboard:");
        invalidatePrefix("profile");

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
          const off = isOfflineNow(offlineRef.current);
          setSavingState(off ? "offline" : "error");
          if (!off) setToast({ kind: "error", id: `err-${Date.now()}` });
        }
      }
    },
    []
  );

  const applyOfflineFallback = useCallback((requestedDate: string) => {
    const activeAmal = getAmalDateString();
    const fallbackDate = requestedDate || activeAmal;
    const snapshot = readOfflineDailySnapshot(fallbackDate);
    const resolvedUserId = snapshot?.userId || userIdRef.current;
    const pendingDraft = readPendingLog(resolvedUserId, fallbackDate);
    const isPastUnCached =
      fallbackDate < activeAmal &&
      !pendingDraft &&
      !hasCachedOfflineDailyDay(fallbackDate);
    const fallbackLog = isPastUnCached
      ? undefined
      : (pendingDraft ?? snapshot?.log);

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
      pickLaterDate(prev, snapshot?.todayStr ?? "", activeAmal, loadedDate)
    );
    if (resolvedUserId) {
      userIdRef.current = resolvedUserId;
      setUserId(resolvedUserId);
    }
    if (snapshot) {
      setGender(snapshot.gender);
      setUserName(snapshot.userName);
    }
    const nextCounts = {
      ...(snapshot?.weekCounts ?? weekCountsRef.current),
      [loadedDate]: countCompletedWaqts(fallbackLog),
    };
    weekCountsRef.current = nextCounts;
    setWeekCounts(nextCounts);
    setLoadError(null);
    setLoading(false);
    setSavingState("idle");
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      updateOffline(true);
    }
    return true;
  }, [updateOffline]);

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

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") flushPendingSave();
    };
    const handlePageHide = () => flushPendingSave();
    const handleOnline = () => {
      updateOffline(false);
      const drafts = listPendingLogs(userIdRef.current);
      for (const draft of drafts) {
        if (draft.log_date) void persistLog(draft, userIdRef.current);
      }
    };
    const handleOffline = () => updateOffline(true);

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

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
    if (deferInitialLoadRef.current) {
      deferInitialLoadRef.current = false;
      return;
    }
    if (selectedDate && skipNextLoadForDateRef.current === selectedDate) {
      skipNextLoadForDateRef.current = null;
      return;
    }

    let active = true;
    const requestedDate = selectedDate;
    if (
      reloadNonce === 0 &&
      requestedDate &&
      isCacheFresh(`daily:${requestedDate}`, 20_000)
    ) {
      return;
    }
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
          if (res.status === 401) {
            if ("serviceWorker" in navigator) {
              navigator.serviceWorker.controller?.postMessage({
                type: "CLEAR_USER_CACHE",
              });
            }
            window.location.replace("/login");
            return;
          }
          if (res.status === 403) {
            setLoadError(LOAD_ERROR_MESSAGE);
            return;
          }
          applyOfflineFallback(requestedDate);
          return;
        }

        const json = (await res.json()) as DailyApiResponse;
        if (!active) return;

        updateOffline(false);

        const loadedDate = json.log.log_date;
        const resolvedUserId = json.userId ?? userIdRef.current;

        if (json.campaign) setCampaign(json.campaign);
        if (json.todayStr) {
          setTodayStr(json.todayStr);
          setCache(META_KEY, json);
        }
        if (!requestedDate) {
          skipNextLoadForDateRef.current = loadedDate;
          setSelectedDate(loadedDate);
        }
        setCache(`daily:${loadedDate}`, json);

        if (json.userId) setUserId(json.userId);
        if (typeof json.userName === "string") setUserName(json.userName);
        setGender(json.gender);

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

      flushPendingSave();
      setLoadError(null);
      setExpandedWaqt(null);
      prevPhaseRef.current = null;
      undoRef.current = null;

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
        setWeekCounts({
          ...(cached.weekCounts ?? {}),
          ...weekCountsRef.current,
        });
        setLoading(false);
      } else if (
        snapshot &&
        (date >= pickLaterDate(todayStrRef.current, getAmalDateString()) ||
          hasCachedOfflineDailyDay(date))
      ) {
        latestLogRef.current = snapshot.log;
        setLog(snapshot.log);
        setGender(snapshot.gender);
        setUserName(snapshot.userName);
        setWeekCounts({
          ...snapshot.weekCounts,
          ...weekCountsRef.current,
          [date]: countCompletedWaqts(snapshot.log),
        });
        setLoading(false);
      } else {
        const empty = createEmptyPrayerLog("");
        latestLogRef.current = empty;
        setLog(empty);
        setSavingState("idle");
        setLoading(true);
      }
    },
    [selectedDate, flushPendingSave]
  );

  useEffect(() => {
    if (urlDateAppliedRef.current || typeof window === "undefined") return;
    urlDateAppliedRef.current = true;
    const paramDate = new URLSearchParams(window.location.search).get("date");
    if (!paramDate || !/^\d{4}-\d{2}-\d{2}$/.test(paramDate)) return;
    const maxDate = pickLaterDate(todayStr, getAmalDateString());
    if (paramDate < "2020-01-01" || (maxDate && paramDate > maxDate)) return;
    if (paramDate !== selectedDate) {
      let cancelled = false;
      queueMicrotask(() => {
        if (!cancelled && aliveRef.current) handleSelectDate(paramDate);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [handleSelectDate, selectedDate, todayStr]);

  const handleChangeLog = useCallback(
    (updater: DailyLogUpdater) => {
      const base = latestLogRef.current;
      if (!base.log_date || base.log_date < "2020-01-01") return;
      const maxEditableDate = pickLaterDate(
        todayStr,
        newDayTarget ?? "",
        getAmalDateString()
      );
      if (maxEditableDate && base.log_date > maxEditableDate) return;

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

      latestLogRef.current = optimistic;
      writePendingLog(userIdRef.current, optimistic);
      const nextWeekCounts = {
        ...weekCountsRef.current,
        [optimistic.log_date]: nextCompleted,
      };
      weekCountsRef.current = nextWeekCounts;
      setLog(optimistic);
      setWeekCounts(nextWeekCounts);
      setSavingState(isOfflineNow(offlineRef.current) ? "offline" : "saving");
      pendingLogRef.current = optimistic;

      saveOfflineDailySnapshot({
        userId: userIdRef.current,
        gender,
        userName: userNameRef.current,
        fajrGoalDays: fajrGoalDaysRef.current,
        todayStr: todayStr || optimistic.log_date,
        weekCounts: nextWeekCounts,
        log: optimistic,
      });

      const dateKey = `daily:${optimistic.log_date}`;
      const cached = getCache<DailyApiResponse>(dateKey)?.data;
      if (cached) {
        setCache(dateKey, {
          ...cached,
          log: optimistic,
          weekCounts: nextWeekCounts,
        });
      }

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        flushPendingSave();
      }, SAVE_DEBOUNCE_MS);
    },
    [flushPendingSave, gender, newDayTarget, todayStr]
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

  // Derived phase, schedule, timeline & past-day state (past days remain editable)
  const selectedRegion = usePrayerRegion();
  const regionCalendarDate = useMemo(
    () =>
      getClockInTimezone(now, selectedRegion.timezone || "Asia/Dhaka").dateStr,
    [now, selectedRegion.timezone]
  );
  const effectiveAmalDate = selectedDate || todayStr || getAmalDateString(now);
  const isPastDay = Boolean(
    (todayStr && effectiveAmalDate < todayStr) ||
      (newDayTarget && effectiveAmalDate < newDayTarget)
  );

  const tomorrowCalendarDate = useMemo(
    () => shiftDateYmd(regionCalendarDate, 1),
    [regionCalendarDate]
  );
  const amalNextCalendarDate = useMemo(
    () => shiftDateYmd(effectiveAmalDate, 1),
    [effectiveAmalDate]
  );
  const neededScheduleDates = useMemo(
    () => [
      regionCalendarDate,
      tomorrowCalendarDate,
      effectiveAmalDate,
      amalNextCalendarDate,
    ],
    [
      regionCalendarDate,
      tomorrowCalendarDate,
      effectiveAmalDate,
      amalNextCalendarDate,
    ]
  );
  const {
    region,
    timezone: regionTimezone,
    source: scheduleSource,
    getSchedule,
  } = useRegionPrayerSchedules(neededScheduleDates);

  const { dateStr: resolvedRegionDate, isFriday } = useMemo(
    () => getClockInTimezone(now, regionTimezone),
    [now, regionTimezone]
  );
  const resolvedTomorrowDate = useMemo(
    () => shiftDateYmd(resolvedRegionDate, 1),
    [resolvedRegionDate]
  );

  const schedule = useMemo(
    () => getSchedule(resolvedRegionDate).schedule,
    [getSchedule, resolvedRegionDate]
  );
  const nextDaySchedule = useMemo(
    () => getSchedule(resolvedTomorrowDate).schedule,
    [getSchedule, resolvedTomorrowDate]
  );
  const amalSchedule = useMemo(
    () => getSchedule(effectiveAmalDate).schedule,
    [getSchedule, effectiveAmalDate]
  );
  const amalNextSchedule = useMemo(
    () => getSchedule(amalNextCalendarDate).schedule,
    [getSchedule, amalNextCalendarDate]
  );

  const phaseState = useMemo(
    () =>
      getPhase(now, schedule, {
        nextFajrMinutes: nextDaySchedule.fajr,
        timeZone: regionTimezone,
      }),
    [now, schedule, nextDaySchedule.fajr, regionTimezone]
  );
  const forbiddenInfo = useMemo(
    () =>
      getActiveForbiddenTimeInfo(
        now,
        schedule,
        nextDaySchedule,
        regionTimezone
      ),
    [now, schedule, nextDaySchedule, regionTimezone]
  );
  const amalForbiddenWindows = useMemo(
    () => getForbiddenPrayerTimes(amalSchedule),
    [amalSchedule]
  );
  const timeline = useMemo(
    () => getDayTimeline(amalSchedule, { nextFajrMinutes: amalNextSchedule.fajr }),
    [amalSchedule, amalNextSchedule.fajr]
  );

  const completedCount = countCompletedWaqts(log);
  const dailyPoints = calculateDailyPoints(log, gender);
  const logMatchesSelection =
    Boolean(log.log_date) && (!selectedDate || log.log_date === selectedDate);

  const logStates = useMemo(() => {
    const map = {} as Record<PrayerName, WaqtLogState>;
    for (const p of WAQT_ORDER) {
      map[p] = getWaqtLogState(log, p, gender);
    }
    return map;
  }, [log, gender]);

  const statuses = useMemo(() => {
    const map = {} as Partial<Record<PrayerName, PrayerStatus>>;
    for (const p of WAQT_ORDER) {
      map[p] = (log[getStatusField(p)] ?? "pending") as PrayerStatus;
    }
    return map;
  }, [log]);

  const waqtItems: WaqtListItem[] = useMemo(() => {
    const ranges: Record<PrayerName, { start: string; range: string }> = {
      fajr: {
        start: formatMinutesToBangla(amalSchedule.fajr),
        range: `${formatMinutesToBangla(amalSchedule.fajr)} – ${formatMinutesToBangla(amalSchedule.sunrise)}`,
      },
      dhuhr: {
        start: formatMinutesToBangla(amalSchedule.dhuhr),
        range: `${formatMinutesToBangla(amalSchedule.dhuhr)} – ${formatMinutesToBangla(amalSchedule.asr)}`,
      },
      asr: {
        start: formatMinutesToBangla(amalSchedule.asr),
        range: `${formatMinutesToBangla(amalSchedule.asr)} – ${formatMinutesToBangla(amalSchedule.maghrib)}`,
      },
      maghrib: {
        start: formatMinutesToBangla(amalSchedule.maghrib),
        range: `${formatMinutesToBangla(amalSchedule.maghrib)} – ${formatMinutesToBangla(amalSchedule.isha)}`,
      },
      isha: {
        start: formatMinutesToBangla(amalSchedule.isha),
        range: `${formatMinutesToBangla(amalSchedule.isha)} – ${formatMinutesToBangla(amalNextSchedule.fajr)}`,
      },
    };

    const currentIdx = phaseState.prayer
      ? WAQT_ORDER.indexOf(phaseState.prayer)
      : -1;
    const isBeforeRegionFajr = phaseState.nowSec < schedule.fajr * 60;
    const effectiveMatchesRegionPrevDay =
      effectiveAmalDate < resolvedRegionDate;

    return WAQT_ORDER.map((prayer, idx) => {
      let timing: WaqtTiming;
      if (isPastDay) {
        timing = "past";
      } else if (effectiveMatchesRegionPrevDay && !isBeforeRegionFajr) {
        timing = "past";
      } else if (!effectiveMatchesRegionPrevDay && isBeforeRegionFajr) {
        timing = "future";
      } else if (phaseState.phase === "duha") {
        timing = prayer === "fajr" ? "past" : "future";
      } else if (isBeforeRegionFajr) {
        // Midnight to Fajr: still yesterday's Amal day, so Isha is current & earlier 4 are past
        timing = prayer === "isha" ? "current" : "past";
      } else if (idx < currentIdx) {
        timing = "past";
      } else if (idx === currentIdx) {
        timing = "current";
      } else {
        timing = "future";
      }

      return {
        prayer,
        timing,
        log,
        points: calculateWaqtPoints(prayer, log, gender),
        rangeBn: ranges[prayer].range,
        startBn: ranges[prayer].start,
      };
    });
  }, [
    amalSchedule,
    amalNextSchedule,
    effectiveAmalDate,
    gender,
    isPastDay,
    log,
    phaseState,
    resolvedRegionDate,
    schedule.fajr,
  ]);

  // Set default expanded waqt once log & live clock are ready, and on phase changes
  useEffect(() => {
    if (isPastDay || loading || !clockReady || !logMatchesSelection) return;
    if (prevPhaseRef.current === phaseState.phase) return;
    prevPhaseRef.current = phaseState.phase;
    setExpandedWaqt(getDefaultExpandedWaqt(phaseState.phase, waqtItems, gender));
  }, [phaseState.phase, waqtItems, gender, isPastDay, loading, clockReady, logMatchesSelection]);

  // Handlers
  const handlePatchWaqt = useCallback(
    (prayer: PrayerName, patch: Partial<DailyPrayerLog>) => {
      handleChangeLog((prev) => ({ ...prev, ...patch }));
    },
    [handleChangeLog]
  );

  const handleToggleFullDayExcused = useCallback(() => {
    if (gender !== "female") return;
    handleChangeLog((prev) => {
      const allExcused = WAQT_ORDER.every(
        (prayer) => prev[getStatusField(prayer)] === "excused"
      );
      const nextStatus: PrayerStatus = allExcused ? "pending" : "excused";
      const next = { ...prev };
      for (const prayer of WAQT_ORDER) {
        next[getStatusField(prayer)] = nextStatus;
        next[getSunnahField(prayer)] = false;
        next[getJamatField(prayer)] = false;
      }
      if (nextStatus === "excused") {
        next.witr_done = false;
      }
      return next;
    });
  }, [gender, handleChangeLog]);

  const handleQuickLog = useCallback(
    (prayer: PrayerName) => {
      const base = latestLogRef.current;
      const sField = getStatusField(prayer);
      const sunField = getSunnahField(prayer);
      const jamField = getJamatField(prayer);

      undoRef.current = {
        prayer,
        prevPatch: {
          [sField]: base[sField],
          [sunField]: base[sunField],
          [jamField]: base[jamField],
          ...(prayer === "isha" ? { witr_done: base.witr_done } : {}),
        },
      };

      const patch = getQuickLogPatch(prayer, gender);
      handleChangeLog((prev) => ({ ...prev, ...patch }));

      setToast({
        kind: "undo",
        id: `undo-${Date.now()}`,
        waqtName: bn.waqt[prayer],
        points: getQuickLogPoints(prayer, gender),
      });
    },
    [gender, handleChangeLog]
  );

  const handleUndo = useCallback(() => {
    const snap = undoRef.current;
    if (!snap) return;
    undoRef.current = null;
    handleChangeLog((prev) => ({ ...prev, ...snap.prevPatch }));
    setToast(null);
  }, [handleChangeLog]);

  const handleJumpToWaqt = useCallback((prayer: PrayerName) => {
    waqtListRef.current?.focusRow(prayer);
  }, []);

  const handleOpenReader = useCallback((kind: ReaderKind) => {
    if (kind === "adhkar") {
      const browserPlugin = window.Capacitor?.Plugins?.Browser;
      if (isCapacitorNative() && browserPlugin?.open) {
        void browserPlugin
          .open({ url: MORNING_EVENING_DUA_PDF_URL, toolbarColor: "#0e3f2d" })
          .catch(() => {
            window.open(MORNING_EVENING_DUA_PDF_URL, "_blank", "noopener,noreferrer");
          });
        return;
      }
      window.open(MORNING_EVENING_DUA_PDF_URL, "_blank", "noopener,noreferrer");
      return;
    }
    setActiveSurah(kind);
  }, []);

  // Date & header formatting
  const dateHeader = useMemo(
    () => formatBanglaDateHeader(effectiveAmalDate, todayStr || effectiveAmalDate),
    [effectiveAmalDate, todayStr]
  );
  const dateLabelBn = `${dateHeader.weekdayBn}, ${dateHeader.dateBn}`;
  const hijriLabelBn = useMemo(
    () => formatBanglaHijriDate(effectiveAmalDate),
    [effectiveAmalDate]
  );
  const firstName = userName?.trim().split(/\s+/)[0]?.slice(0, 20);
  const greetingBn = bn.greeting(phaseState.phase, firstName);

  const dateStripDays = useMemo(() => {
    const baseToday = todayStr || effectiveAmalDate;
    const strip = getSevenDayStrip(baseToday);
    return strip.map((d) => {
      const [y, m, day] = d.date.split("-").map(Number);
      const dt = new Date(Date.UTC(y, m - 1, day, 12, 0, 0));
      const count = weekCounts[d.date] ?? 0;
      const hasLog =
        d.date === effectiveAmalDate && logMatchesSelection
          ? completedCount > 0 || count > 0
          : count > 0;
      return {
        date: d.date,
        weekday: dt.getUTCDay(),
        dayOfMonth: day,
        hasLog,
      };
    });
  }, [todayStr, effectiveAmalDate, weekCounts, logMatchesSelection, completedCount]);

  const campaignStripProps = useMemo(() => {
    if (!campaign || !todayStr) return null;
    const days = campaign.campaignDays || DEFAULT_CAMPAIGN_DAYS;
    const title = campaign.campaignTitle || DEFAULT_CAMPAIGN_TITLE;
    const progress = calculateCampaignDayProgress(campaign.startDate, days, todayStr);
    if (!progress || progress.notStarted || progress.isCompleted || progress.dayNumber < 1) {
      return null;
    }
    return {
      name: title,
      day: progress.dayNumber,
      total: days,
      href: "/dashboard/progress",
    };
  }, [campaign, todayStr]);

  const myAmalItems = useMemo(
    () =>
      customAmals.map((item) => ({
        id: item.id,
        label: item.titleBn,
        done: Boolean(customChecks[item.id]),
      })),
    [customAmals, customChecks]
  );

  const noteSaveState =
    savingState === "saving"
      ? ("saving" as const)
      : savingState === "saved"
        ? ("saved" as const)
        : ("idle" as const);

  // Loading or error shells inside .rf-today-scope
  if (loading) {
    return (
      <div className="rf-page rf-today-scope" data-phase={phaseState.phase}>
        <div className="relative isolate min-h-[220px]">
          <TodaySkyBackdrop phase={phaseState.phase} />
        </div>
        <div className="mx-auto -mt-10 max-w-[640px] space-y-4 px-4 pb-24 lg:max-w-[1100px]">
          <div className="rf-card h-56 animate-pulse" />
          <div className="rf-card h-16 animate-pulse" />
          <div className="rf-card h-20 animate-pulse" />
        </div>
        <BottomNav embedded />
      </div>
    );
  }

  if (loadError || !logMatchesSelection) {
    return (
      <div className="rf-page rf-today-scope flex min-h-dvh flex-col items-center justify-center px-4 text-center" data-phase={phaseState.phase}>
        <div className="rf-card max-w-md p-6">
          <p role="alert" className="text-[16px] font-semibold text-[var(--ink)]">
            {loadError ?? "তথ্য লোড করা যায়নি"}
          </p>
          <p className="mt-1.5 text-[14px] text-[var(--ink-muted)]">
            আপনার পূর্বের সংরক্ষিত হিসাব সুরক্ষিত রাখতে ডাটা পুনরায় লোড করুন।
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setReloadNonce((n) => n + 1);
            }}
            className="rf-btn rf-btn-primary mt-5 w-full"
          >
            <RefreshCw className="size-4" aria-hidden="true" />
            আবার লোড করুন
          </button>
        </div>
        <BottomNav embedded />
      </div>
    );
  }

  const showEndOfDay = !isPastDay && phaseState.phase === "isha";
  const effectiveNaflDetails = log.nafl_details ?? {};
  const naflChecked = hasAnyNaflDone(log);
  const regionBoundaryMismatch =
    (effectiveAmalDate < resolvedRegionDate &&
      phaseState.nowSec >= schedule.fajr * 60) ||
    (effectiveAmalDate === resolvedRegionDate &&
      phaseState.nowSec < schedule.fajr * 60);
  const nowCardPhase = regionBoundaryMismatch
    ? { ...phaseState, prayer: null }
    : phaseState;

  return (
    <>
      <TodayScreenView
        phase={phaseState.phase}
        sealed={false}
        isPastDay={isPastDay}
        onBackToToday={() =>
          handleSelectDate(
            pickLaterDate(newDayTarget ?? "", todayStr, getAmalDateString())
          )
        }
        showEndOfDay={showEndOfDay}
        heading={{
          titleBn: isPastDay ? bn.pastDay.desktopHeading : bn.sections.desktopHeading,
          dateBn: dateLabelBn,
          hijriBn: hijriLabelBn,
        }}
        campaign={campaignStripProps}
        dateStrip={{
          days: dateStripDays,
          selectedDate: effectiveAmalDate,
          todayDate: todayStr || effectiveAmalDate,
          onSelect: handleSelectDate,
        }}
        waqtList={{
          ref: waqtListRef,
          items: waqtItems,
          gender,
          expanded: expandedWaqt,
          onExpandedChange: setExpandedWaqt,
          onPatch: handlePatchWaqt,
          onQuickLog: handleQuickLog,
          onToggleFullDayExcused: handleToggleFullDayExcused,
        }}
        forbiddenTimes={{
          windows: amalForbiddenWindows,
          activeKey: isPastDay ? null : (forbiddenInfo.current?.key ?? null),
          secondsRemaining: forbiddenInfo.secondsRemaining,
          locationNameBn: region.nameBn,
          source: scheduleSource,
          onOpenRegionPicker: () => setRegionPickerOpen(true),
        }}
        extra={{
          quran: Boolean(log.quran_recitation),
          hadith: Boolean(log.hadith_reading),
          naflDone: naflChecked,
          naflCount: Object.values(effectiveNaflDetails).filter(Boolean).length,
          onToggle: (key) =>
            handleChangeLog((prev) => ({
              ...prev,
              [key]: !prev[key],
            })),
          onOpenNafl: () => setNaflOpen(true),
        }}
        nafl={{
          open: naflOpen,
          details: effectiveNaflDetails,
          onToggle: (key: NaflDetailKey) =>
            handleChangeLog((prev) => {
              const nextDetails = {
                ...(prev.nafl_details ?? {}),
                [key]: !prev.nafl_details?.[key],
              };
              const anyDone = hasAnyNaflDone({ nafl_details: nextDetails });
              return {
                ...prev,
                nafl_details: nextDetails,
                nafl_prayer: anyDone,
              };
            }),
          onClose: () => setNaflOpen(false),
        }}
        reader={{
          phase: phaseState.phase,
          isFriday,
          onOpenReader: handleOpenReader,
          onOpenAll: () => setAllReadersOpen(true),
        }}
        myAmal={{
          items: myAmalItems,
          onToggle: (id) =>
            toggleCustomAmalCheck(userId, effectiveAmalDate, id),
          onAdd: () => setCustomModal({ mode: "add" }),
          onEdit: (id) => {
            const found = customAmals.find((a) => a.id === id);
            if (found) {
              setCustomModal({ mode: "edit", id: found.id, title: found.titleBn });
            }
          },
        }}
        note={{
          value: log.note ?? "",
          onChange: (val) =>
            handleChangeLog((prev) => ({ ...prev, note: val })),
          saveState: noteSaveState,
          summary: { points: dailyPoints, waqts: completedCount },
        }}
        toast={{
          toast,
          onUndo: handleUndo,
          onRetry: handleRetrySave,
          onNewDay: () => {
            if (!newDayTarget) return;
            setTodayStr(newDayTarget);
            setNewDayTarget(null);
            setToast(null);
            handleSelectDate(newDayTarget);
          },
          onDismiss: (id) =>
            setToast((curr) => (curr && curr.id === id ? null : curr)),
        }}
        slots={{
          sky: <TodaySkyBackdrop phase={phaseState.phase} />,
          appBar: (
            <TodayAppBar
              isOffline={isOffline}
              unreadCount={unreadCount}
              onOpenHelp={() => setHelpOpen(true)}
              onOpenNotifications={() => setNotifOpen(true)}
            />
          ),
          dateBar: (
            <TodayMobileDateChip
              dateLabelBn={dateLabelBn}
              hijriLabelBn={hijriLabelBn}
              onOpenDatePicker={() => setDatePickerOpen(true)}
            />
          ),
          desktopTopBar: (
            <TodayDesktopTopBar
              isOffline={isOffline}
              unreadCount={unreadCount}
              onOpenHelp={() => setHelpOpen(true)}
              onOpenNotifications={() => setNotifOpen(true)}
            />
          ),
          hero: isPastDay ? undefined : (
            <NowHero
              phase={phaseState}
              greetingBn={greetingBn}
              forbidden={forbiddenInfo}
              locationNameBn={region.nameBn}
              onOpenRegionPicker={() => setRegionPickerOpen(true)}
            />
          ),
          nowCard: isPastDay ? (
            <SealedSummaryCard
              dateLabelBn={dateLabelBn}
              timeline={timeline}
              logStates={logStates}
              statuses={statuses}
              points={dailyPoints}
              completedCount={completedCount}
              onSelectWaqt={handleJumpToWaqt}
            />
          ) : (
            <NowCard
              phase={nowCardPhase}
              timeline={timeline}
              logStates={logStates}
              statuses={statuses}
              points={dailyPoints}
              completedCount={completedCount}
              gender={gender}
              onQuickLog={handleQuickLog}
              onJumpToWaqt={handleJumpToWaqt}
            />
          ),
          bottomNav: <BottomNav embedded />,
        }}
      />

      {/* Shared Modals & Notification Dialog */}
      <NotificationBell
        hideTrigger
        externalOpen={notifOpen}
        onExternalOpenChange={setNotifOpen}
        onUnreadCountChange={setUnreadCount}
      />

      {datePickerOpen ? (
        <TodayDatePickerDialog
          open={datePickerOpen}
          todayStr={todayStr || effectiveAmalDate}
          selectedDate={effectiveAmalDate}
          onSelectDate={handleSelectDate}
          onClose={() => setDatePickerOpen(false)}
        />
      ) : null}

      {regionPickerOpen ? (
        <RegionPickerModal
          open={regionPickerOpen}
          activeRegion={region}
          onClose={() => setRegionPickerOpen(false)}
        />
      ) : null}

      {helpOpen ? (
        <ScoringGuideModal onClose={() => setHelpOpen(false)} />
      ) : null}

      {allReadersOpen ? (
        <AllReadersSheet
          open={allReadersOpen}
          onClose={() => setAllReadersOpen(false)}
          onSelectReader={handleOpenReader}
        />
      ) : null}

      {activeSurah ? (
        <SurahReaderModal
          surahKey={activeSurah}
          onClose={() => setActiveSurah(null)}
        />
      ) : null}

      {customModal ? (
        <CustomAmalDialog
          mode={customModal.mode}
          initialTitle={customModal.mode === "edit" ? customModal.title : ""}
          onSave={(newTitle) => {
            if (customModal.mode === "add") {
              addCustomAmal(userId, newTitle);
            } else {
              removeCustomAmal(userId, customModal.id);
              addCustomAmal(userId, newTitle);
            }
          }}
          onDelete={
            customModal.mode === "edit"
              ? () => removeCustomAmal(userId, customModal.id)
              : undefined
          }
          onClose={() => setCustomModal(null)}
        />
      ) : null}
    </>
  );
}
