import { memo } from "react";
import { Clock, CloudSun, Moon, Sun, Sunrise, Sunset, Users } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { Gender, PrayerName, WaqtProgressStat } from "@/types/amal";

const PRAYER_ICONS: Record<PrayerName, typeof Sunrise> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

interface WaqtProgressListProps {
  waqtStats: WaqtProgressStat[];
  gender?: Gender;
}

export const WaqtProgressList = memo(function WaqtProgressList({
  waqtStats,
  gender = "male",
}: WaqtProgressListProps) {
  const isFemale = gender === "female";

  return (
    <section className="mb-card h-full p-4 sm:p-5">
      <h2 className="text-lg font-bold text-[#1a241d]">ফরজ নামাজ</h2>
      <p className="mt-0.5 text-xs text-[#667068]">
        {isFemale ? "সময়মতো আদায়সহ হিসাব" : "জামাত ও সময়মতো আদায়ের হিসাব"}
      </p>

      <div className="mt-4 space-y-4">
        {waqtStats.map((stat) => {
          const Icon = PRAYER_ICONS[stat.key];
          const ontimePercent = stat.ontimePercent ?? stat.completionPercent;

          return (
            <div key={stat.key} className="flex items-start gap-2.5 sm:gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a] sm:h-11 sm:w-11">
                <Icon className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-2 text-[13px] sm:text-sm">
                  <span className="font-bold text-[#1a241d]">
                    {stat.labelBn}
                  </span>
                  <span className="font-semibold text-[#667068]">
                    {toBanglaNumber(stat.completedDays)}/
                    {toBanglaNumber(stat.totalDays)} ·{" "}
                    <span className="text-[#1a241d]">
                      {toBanglaNumber(stat.completionPercent)}%
                    </span>
                  </span>
                </div>

                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#efeae0]">
                  <div
                    className="h-full rounded-full bg-[#0e5b3a] transition-[width] duration-300 ease-out"
                    style={{
                      width: `${Math.min(100, stat.completionPercent)}%`,
                    }}
                  />
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#667068]">
                  {isFemale ? (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      সময়মতো {toBanglaNumber(ontimePercent)}%
                    </span>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" />
                        জামাতে {toBanglaNumber(stat.jamatPercent)}%
                      </span>
                      <span className="text-[11px] opacity-80">
                        · সময়মতো {toBanglaNumber(ontimePercent)}%
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
});
