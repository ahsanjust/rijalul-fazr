import { History, RotateCcw } from "lucide-react";
import { bn } from "@/lib/i18n/todayBn";

export interface SealedBannerProps {
  onBackToToday?: () => void;
}

/**
 * Shown when viewing a past Amal day. Past days remain fully editable so
 * members who forgot to log on time can still update their prayers & amals.
 */
export function SealedBanner({ onBackToToday }: SealedBannerProps) {
  return (
    <div className="rf-sealed" role="status">
      <History className="size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="rf-sealed-title">{bn.pastDay.bannerTitle}</p>
        <p className="rf-sealed-caption">{bn.pastDay.bannerCaption}</p>
      </div>
      {onBackToToday ? (
        <button
          type="button"
          onClick={onBackToToday}
          className="rf-btn rf-btn-tonal rf-btn-compact shrink-0 px-3 text-[13px]"
        >
          <RotateCcw className="size-3.5" aria-hidden="true" />
          <span>{bn.pastDay.backToToday}</span>
        </button>
      ) : null}
    </div>
  );
}
