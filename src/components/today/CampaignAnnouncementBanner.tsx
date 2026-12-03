"use client";

import { useEffect, useState } from "react";
import { CalendarClock, Megaphone } from "lucide-react";
import {
  calculateCampaignDayProgress,
  DEFAULT_CAMPAIGN_DAYS,
  DEFAULT_CAMPAIGN_TITLE,
} from "@/lib/campaign";
import { toBanglaNumber } from "@/lib/scoring";
import type { CampaignSettings } from "@/types/amal";

interface CampaignAnnouncementBannerProps {
  todayStr: string;
}

export function CampaignAnnouncementBanner({
  todayStr,
}: CampaignAnnouncementBannerProps) {
  const [campaign, setCampaign] = useState<CampaignSettings | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/campaign", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: CampaignSettings | null) => {
        if (active && data) setCampaign(data);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, []);

  if (!campaign) return null;

  const days = campaign.campaignDays || DEFAULT_CAMPAIGN_DAYS;
  const title = campaign.campaignTitle || DEFAULT_CAMPAIGN_TITLE;
  const progress = calculateCampaignDayProgress(
    campaign.startDate,
    days,
    todayStr
  );
  const hasAnnouncement = Boolean(campaign.announcementText?.trim());

  if (!progress && !hasAnnouncement) return null;

  return (
    <section aria-label="ক্যাম্পেইন ঘোষণা" className="milestone-callout">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-accent">
          <CalendarClock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <p className="text-[13px] font-semibold">
            {title} · {toBanglaNumber(days)} দিন
          </p>
        </div>

        {progress && (
          <span className="text-[12px] font-semibold tabular-nums text-warning">
            {progress.notStarted
              ? "শীঘ্রই শুরু"
              : progress.isCompleted
                ? `${toBanglaNumber(days)} দিন সম্পন্ন`
                : `দিন ${toBanglaNumber(progress.dayNumber)}/${toBanglaNumber(days)}`}
          </span>
        )}
      </div>

      {hasAnnouncement && (
        <div className="mt-2 flex items-start gap-2 text-[13px] leading-relaxed text-text">
          <Megaphone className="mt-1 h-3.5 w-3.5 shrink-0 text-warning" aria-hidden="true" />
          <p>{campaign.announcementText}</p>
        </div>
      )}
    </section>
  );
}
