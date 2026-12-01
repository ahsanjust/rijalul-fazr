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
    <section
      aria-label="ক্যাম্পেইন ঘোষণা"
      className="mb-card border-[#bfe0cc] bg-[#f4faf6] p-3.5 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#e7f3ec] text-[#0e5b3a]">
            <CalendarClock className="h-4 w-4" />
          </span>
          <p className="text-xs font-bold text-[#0e5b3a]">
            {title} · {toBanglaNumber(days)} দিন
          </p>
        </div>

        {progress && (
          <span className="rounded-full border border-[#c59b27]/35 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-[#8a6d12]">
            {progress.notStarted
              ? "ক্যাম্পেইন শীঘ্রই শুরু হচ্ছে"
              : progress.isCompleted
                ? `${toBanglaNumber(days)} দিনের ক্যাম্পেইন সম্পন্ন`
                : `দিন ${toBanglaNumber(progress.dayNumber)}/${toBanglaNumber(days)} · বাকি ${toBanglaNumber(progress.remainingDays)} দিন`}
          </span>
        )}
      </div>

      {hasAnnouncement && (
        <div className="mt-2.5 flex items-start gap-2 rounded-xl border border-[#e8e3d7] bg-white px-3 py-2 text-xs leading-relaxed text-[#1a241d]">
          <Megaphone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#c59b27]" />
          <p>{campaign.announcementText}</p>
        </div>
      )}
    </section>
  );
}
