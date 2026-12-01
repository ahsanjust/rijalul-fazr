import { memo } from "react";
import { toBanglaNumber } from "@/lib/scoring";
import { Gender, WaqtProgressStat } from "@/types/amal";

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
    <section className="surface section h-full">
      <h2 className="section-title">ফরজ নামাজ</h2>
      <p className="section-description">{isFemale ? "সময়মতো আদায়সহ হিসাব" : "জামাত ও সময়মতো আদায়ের হিসাব"}</p>
      <div className="mt-6 space-y-5">
        {waqtStats.map((stat) => (
          <div key={stat.key}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold">{stat.labelBn}</h3>
              <p className="text-sm text-muted">{toBanglaNumber(stat.completedDays)}/{toBanglaNumber(stat.totalDays)} দিন · <strong className="text-text">{toBanglaNumber(stat.completionPercent)}%</strong></p>
            </div>
            <div className="progress-track mt-2" role="progressbar" aria-label={`${stat.labelBn} আদায়`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={stat.completionPercent}>
              <div className="progress-fill" style={{ width: `${Math.min(100, stat.completionPercent)}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">
              {isFemale
                ? `সময়মতো ${toBanglaNumber(stat.ontimePercent ?? stat.completionPercent)}%`
                : `জামাতে ${toBanglaNumber(stat.jamatPercent)}% · সময়মতো ${toBanglaNumber(stat.ontimePercent ?? stat.completionPercent)}%`}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
});
