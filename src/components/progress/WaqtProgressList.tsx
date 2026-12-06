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
    <section className="surface h-full rounded-2xl p-5 sm:p-6">
      <p className="eyebrow mb-1">
        <span className="eyebrow-rule" aria-hidden="true" />
        <span>{isFemale ? "সময়মতো আদায়" : "জামাত ও সময়মতো আদায়"}</span>
      </p>
      <h2 className="section-title">৫ ওয়াক্ত ফরজ নামাজ</h2>

      <div className="mt-4 space-y-3">
        {waqtStats.map((stat) => (
          <div
            key={stat.key}
            className="rounded-xl border border-border bg-surface-2 p-3.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-text">
                {stat.labelBn}
              </h3>
              <p className="text-[13px] tabular-nums text-muted">
                {toBanglaNumber(stat.completedDays)}/
                {toBanglaNumber(stat.totalDays)} দিন ·{" "}
                <strong className="text-accent">
                  {toBanglaNumber(stat.completionPercent)}%
                </strong>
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
            <p className="mt-1.5 text-[12px] tabular-nums text-text-3">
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
