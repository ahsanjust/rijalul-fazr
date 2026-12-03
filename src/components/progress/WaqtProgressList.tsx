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
    <section className="h-full border-t border-border pt-7">
      <p className="eyebrow">
        <span className="eyebrow-rule" aria-hidden="true" />
        <span>{isFemale ? "সময়মতো আদায়সহ" : "জামাত ও সময়মতো আদায়"}</span>
      </p>
      <h2 className="section-title">ফরজ নামাজ</h2>

      <div className="mt-5 space-y-4">
        {waqtStats.map((stat) => (
          <div key={stat.key}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-text">{stat.labelBn}</h3>
              <p className="text-sm tabular-nums text-muted">
                {toBanglaNumber(stat.completedDays)}/{toBanglaNumber(stat.totalDays)} দিন ·{" "}
                <strong className="text-accent">{toBanglaNumber(stat.completionPercent)}%</strong>
              </p>
            </div>
            <div
              className="progress-track mt-2"
              role="progressbar"
              aria-label={`${stat.labelBn} আদায়`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={stat.completionPercent}
            >
              <div
                className="progress-fill"
                style={{ width: `${Math.min(100, stat.completionPercent)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[13px] tabular-nums text-text-3">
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
