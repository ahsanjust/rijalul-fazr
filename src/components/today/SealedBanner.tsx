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
      <div className="rf-sealed-head">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="rf-sealed-badge" aria-hidden="true">
            <History className="size-4.5" />
          </span>
          <p className="rf-sealed-title">{bn.pastDay.bannerTitle}</p>
        </div>

        {onBackToToday ? (
          <button
            type="button"
            onClick={onBackToToday}
            className="rf-sealed-action"
          >
            <RotateCcw className="size-3.5" aria-hidden="true" />
            <span>{bn.pastDay.backToToday}</span>
          </button>
        ) : null}
      </div>

      <p className="rf-sealed-caption">{bn.pastDay.bannerCaption}</p>
    </div>
  );
}
