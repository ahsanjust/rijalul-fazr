import { bn } from "@/lib/i18n/todayBn";
import { LockIcon } from "./icons";

/** Shown when the viewed day is sealed. Gold, never red or error-grey. */
export function SealedBanner() {
  return (
    <div className="rf-sealed" role="status">
      <LockIcon size={22} />
      <div>
        <p className="rf-sealed-title">{bn.sealed.bannerTitle}</p>
        <p className="rf-sealed-caption">{bn.sealed.bannerCaption}</p>
      </div>
    </div>
  );
}
