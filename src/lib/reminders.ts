import { readOfflineDailySnapshot } from "@/lib/offlineSnapshot";
import { readSavedPrayerRegion } from "@/lib/prayerRegions";
import { getRegionDaySchedule } from "@/lib/prayerScheduleClient";
import {
  getActiveForbiddenTimeInfo,
  getActivePrayerInfo,
  getAmalDateString,
  getClockInTimezone,
  shiftDateYmd,
} from "@/lib/prayerTimes";
import { getStatusField, isPrayerDone, toBanglaNumber } from "@/lib/scoring";

export interface ReminderPreferences {
  enabled: boolean;
  fajrStart: boolean;
  endingSoon: boolean;
  forbiddenTime: boolean;
  ishaSleep: boolean;
}

export const DEFAULT_REMINDER_PREFS: ReminderPreferences = {
  enabled: false,
  fajrStart: true,
  endingSoon: true,
  forbiddenTime: true,
  ishaSleep: true,
};

const PREFS_KEY = "rf_reminder_prefs";
const FIRED_PREFIX = "rf_reminder_fired";
const listeners = new Set<() => void>();
let cachedRaw = "";
let cachedSnapshot: ReminderPreferences = DEFAULT_REMINDER_PREFS;

function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readReminderPreferences(): ReminderPreferences {
  const store = getStorage();
  if (!store) return DEFAULT_REMINDER_PREFS;

  try {
    const raw = store.getItem(PREFS_KEY) ?? "";
    if (raw === cachedRaw && cachedRaw !== "") return cachedSnapshot;
    if (!raw) {
      cachedRaw = "";
      cachedSnapshot = DEFAULT_REMINDER_PREFS;
      return cachedSnapshot;
    }
    const parsed = JSON.parse(raw) as Partial<ReminderPreferences> | null;
    if (!parsed || typeof parsed !== "object") return DEFAULT_REMINDER_PREFS;
    cachedRaw = raw;
    cachedSnapshot = {
      enabled: Boolean(parsed.enabled),
      fajrStart: parsed.fajrStart !== false,
      endingSoon: parsed.endingSoon !== false,
      forbiddenTime: parsed.forbiddenTime !== false,
      ishaSleep: parsed.ishaSleep !== false,
    };
    return cachedSnapshot;
  } catch {
    return DEFAULT_REMINDER_PREFS;
  }
}

export function saveReminderPreferences(next: ReminderPreferences): void {
  const store = getStorage();
  if (!store) return;

  try {
    const raw = JSON.stringify(next);
    store.setItem(PREFS_KEY, raw);
    cachedRaw = raw;
    cachedSnapshot = next;
  } catch {
    // Ignore storage failures.
  }
  for (const listener of listeners) listener();
}

export function subscribeReminderPreferences(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PREFS_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function getNotificationPermissionState():
  | NotificationPermission
  | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function showLocalNotification(
  title: string,
  body: string,
  tag: string
): Promise<boolean> {
  if (getNotificationPermissionState() !== "granted") return false;

  try {
    if ("serviceWorker" in navigator) {
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
      ]);
      if (registration?.showNotification) {
        await registration.showNotification(title, {
          body,
          icon: "/icon?v=2",
          badge: "/icon?v=2",
          tag,
        });
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: "/icon?v=2",
      tag,
    });
    return true;
  } catch {
    return false;
  }
}

function wasFiredToday(dateStr: string, kind: string): boolean {
  const store = getStorage();
  if (!store) return true;
  try {
    return store.getItem(`${FIRED_PREFIX}:${dateStr}:${kind}`) === "1";
  } catch {
    return true;
  }
}

function markFiredToday(dateStr: string, kind: string): void {
  const store = getStorage();
  if (!store) return;
  try {
    store.setItem(`${FIRED_PREFIX}:${dateStr}:${kind}`, "1");
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Evaluates active prayer windows and selected region clock against user reminder
 * preferences and fires at most one notification per reminder type per day.
 */
export async function evaluateAndFireReminders(
  now: Date = new Date()
): Promise<void> {
  const prefs = readReminderPreferences();
  if (!prefs.enabled) return;
  if (getNotificationPermissionState() !== "granted") return;

  const amalDate = getAmalDateString(now);
  const region = readSavedPrayerRegion();
  const { dateStr: localDate, nowSeconds } = getClockInTimezone(
    now,
    region.timezone
  );
  const { schedule, timezone } = getRegionDaySchedule(region, localDate);
  const { schedule: nextSchedule } = getRegionDaySchedule(
    region,
    shiftDateYmd(localDate, 1)
  );
  const info = getActivePrayerInfo(now, { schedule, timeZone: timezone });
  const forbidden = getActiveForbiddenTimeInfo(
    now,
    schedule,
    nextSchedule,
    timezone
  );
  const regionAmalDate =
    nowSeconds < schedule.fajr * 60
      ? shiftDateYmd(localDate, -1)
      : localDate;
  const snapshot =
    readOfflineDailySnapshot(regionAmalDate) ??
    readOfflineDailySnapshot(amalDate);
  const log =
    snapshot?.log?.log_date === regionAmalDate ||
    snapshot?.log?.log_date === amalDate
      ? snapshot.log
      : undefined;

  // 1. Forbidden prayer time alert (sunrise, zawal, or sunset window)
  if (
    prefs.forbiddenTime &&
    forbidden.isForbidden &&
    forbidden.current &&
    !wasFiredToday(localDate, `forbidden_${forbidden.current.key}`)
  ) {
    const remMins = Math.max(1, Math.ceil(forbidden.secondsRemaining / 60));
    const shown = await showLocalNotification(
      `${forbidden.current.labelBn} চলছে`,
      `${forbidden.current.noteBn} (${forbidden.current.rangeBn} · আর ${toBanglaNumber(remMins)} মিনিট বাকি)।`,
      `rf-forbidden-${forbidden.current.key}-${localDate}`
    );
    if (shown) markFiredToday(localDate, `forbidden_${forbidden.current.key}`);
  }

  // 2. Fajr start reminder (during Fajr window while Fajr is still pending)
  if (
    prefs.fajrStart &&
    info.currentKey === "fajr" &&
    (!log || !isPrayerDone(log.fajr_status)) &&
    !wasFiredToday(regionAmalDate, "fajr_start")
  ) {
    const shown = await showLocalNotification(
      "ফজরের ওয়াক্ত শুরু হয়েছে",
      `সূর্যোদয়ের আগেই ফজর আদায় করে আজকের হিসাব শুরু করুন (${info.formattedTimes.fajr})।`,
      `rf-fajr-${regionAmalDate}`
    );
    if (shown) markFiredToday(regionAmalDate, "fajr_start");
  }

  // 3. Active waqt ending-soon reminder (<= 20 mins left and still pending)
  if (
    prefs.endingSoon &&
    info.currentKey &&
    info.secondsRemaining <= 20 * 60 &&
    (!log || !isPrayerDone(log[getStatusField(info.currentKey)])) &&
    !wasFiredToday(regionAmalDate, `ending_${info.currentKey}`)
  ) {
    const shown = await showLocalNotification(
      `${info.currentLabelBn} শেষ হতে যাচ্ছে`,
      `${info.countdownTitleBn} — এখনো আদায় চিহ্নিত হয়নি।`,
      `rf-ending-${info.currentKey}-${regionAmalDate}`
    );
    if (shown) markFiredToday(regionAmalDate, `ending_${info.currentKey}`);
  }

  // 4. Night early-sleep reminder (10:30 PM - 11:15 PM local time)
  if (prefs.ishaSleep) {
    const mins = Math.floor(nowSeconds / 60);
    if (
      mins >= 22 * 60 + 30 &&
      mins <= 23 * 60 + 15 &&
      !wasFiredToday(regionAmalDate, "isha_sleep")
    ) {
      const shown = await showLocalNotification(
        "ফজরের জন্য তাড়াতাড়ি ঘুমের প্রস্তুতি নিন",
        "এশা ও বিতর আদায় করে ওযুসহ ঘুমালে ফজরে ওঠা সহজ হয়।",
        `rf-sleep-${regionAmalDate}`
      );
      if (shown) markFiredToday(regionAmalDate, "isha_sleep");
    }
  }
}
