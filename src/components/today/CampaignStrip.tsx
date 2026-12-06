import Link from "next/link";
import { bn } from "@/lib/i18n/todayBn";
import { ChevronRightIcon } from "./icons";

export interface CampaignStripProps {
  /** campaignTitle from the existing campaign settings. */
  name: string;
  /** 1-based day of the campaign. */
  day: number;
  /** campaignDays from the existing campaign settings. */
  total: number;
  /** Until a Community screen exists the strip links to Progress. */
  href?: string;
}

/** Thin 44px strip. The parent renders it only while a campaign is active. */
export function CampaignStrip({ name, day, total, href = "/dashboard/progress" }: CampaignStripProps) {
  return (
    <Link href={href} className="rf-campaign">
      <span>{bn.campaign.strip(name, day, total)}</span>
      <ChevronRightIcon size={20} />
    </Link>
  );
}
