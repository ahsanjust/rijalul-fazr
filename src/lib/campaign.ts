import type { CampaignSettings } from "@/types/amal";

export const DEFAULT_CAMPAIGN_DAYS = 30;
export const DEFAULT_CAMPAIGN_TITLE = "রিজালুল-ফজর ক্যাম্পেইন";

export function getDefaultCampaignSettings(tableReady = false): CampaignSettings {
  return {
    campaignDays: DEFAULT_CAMPAIGN_DAYS,
    campaignTitle: DEFAULT_CAMPAIGN_TITLE,
    announcementText: "",
    startDate: null,
    updatedAt: null,
    tableReady,
  };
}

/**
 * Detects Postgres/PostgREST missing-table errors so the app gracefully falls
 * back to the 30-day default before the latest schema migration is applied.
 */
export function isMissingTableError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: string; message?: string };
  if (err.code === "42P01" || err.code === "PGRST205") return true;
  const msg = (err.message ?? "").toLowerCase();
  return (
    msg.includes("could not find the table") ||
    msg.includes("does not exist") ||
    msg.includes("schema cache")
  );
}

/**
 * Computes which day of the active campaign `todayStr` falls on when the admin
 * has configured a campaign start date.
 */
export function calculateCampaignDayProgress(
  startDate: string | null,
  campaignDays: number,
  todayStr: string
): {
  dayNumber: number;
  remainingDays: number;
  isCompleted: boolean;
  notStarted: boolean;
} | null {
  if (!startDate || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayStr)) return null;

  const startMs = Date.parse(`${startDate}T00:00:00Z`);
  const todayMs = Date.parse(`${todayStr}T00:00:00Z`);
  if (!Number.isFinite(startMs) || !Number.isFinite(todayMs)) return null;

  const diffDays = Math.floor((todayMs - startMs) / 86_400_000);
  if (diffDays < 0) {
    return {
      dayNumber: 0,
      remainingDays: campaignDays,
      isCompleted: false,
      notStarted: true,
    };
  }

  const dayNumber = diffDays + 1;
  const isCompleted = dayNumber > campaignDays;
  const remainingDays = Math.max(0, campaignDays - dayNumber);

  return {
    dayNumber: Math.min(dayNumber, campaignDays),
    remainingDays,
    isCompleted,
    notStarted: false,
  };
}
