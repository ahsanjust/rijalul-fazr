import { createServiceAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import {
  DEFAULT_CAMPAIGN_DAYS,
  DEFAULT_CAMPAIGN_TITLE,
  getDefaultCampaignSettings,
  isMissingTableError,
} from "@/lib/campaign";
import type { CampaignSettings } from "@/types/amal";

/**
 * Reads the global admin-controlled campaign settings from Supabase.
 * Server-only; falls back cleanly to the 30-day default when unconfigured
 * or before the campaign_settings migration is applied.
 */
export async function getCampaignSettingsServer(): Promise<CampaignSettings> {
  if (!isSupabaseConfigured()) {
    return getDefaultCampaignSettings(false);
  }

  const adminClient = createServiceAdminClient();
  if (!adminClient) {
    return getDefaultCampaignSettings(false);
  }

  try {
    const { data, error } = await adminClient
      .from("campaign_settings")
      .select(
        "campaign_days, campaign_title, announcement_text, start_date, updated_at"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) {
      return getDefaultCampaignSettings(false);
    }

    if (!data) {
      return getDefaultCampaignSettings(true);
    }

    const parsedDays = Number(data.campaign_days);
    const campaignDays =
      Number.isInteger(parsedDays) && parsedDays >= 1 && parsedDays <= 365
        ? parsedDays
        : DEFAULT_CAMPAIGN_DAYS;

    return {
      campaignDays,
      campaignTitle:
        typeof data.campaign_title === "string" && data.campaign_title.trim()
          ? data.campaign_title.trim()
          : DEFAULT_CAMPAIGN_TITLE,
      announcementText:
        typeof data.announcement_text === "string"
          ? data.announcement_text.trim()
          : "",
      startDate:
        typeof data.start_date === "string" && data.start_date
          ? data.start_date
          : null,
      updatedAt:
        typeof data.updated_at === "string" ? data.updated_at : null,
      tableReady: true,
    };
  } catch (err) {
    if (isMissingTableError(err)) {
      return getDefaultCampaignSettings(false);
    }
    return getDefaultCampaignSettings(false);
  }
}
