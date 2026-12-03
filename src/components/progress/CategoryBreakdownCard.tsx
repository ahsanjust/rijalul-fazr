import { memo } from "react";
import { toBanglaNumber } from "@/lib/scoring";
import type { CategoryProgressStat } from "@/types/amal";

interface CategoryBreakdownCardProps {
  categoryStats: CategoryProgressStat[];
}

export const CategoryBreakdownCard = memo(function CategoryBreakdownCard({
  categoryStats,
}: CategoryBreakdownCardProps) {
  return (
    <section className="border-t border-border pt-7">
      <p className="eyebrow">
        <span className="eyebrow-rule" aria-hidden="true" />
        <span>নামাজ ও দৈনিক নফল</span>
      </p>
      <h2 className="section-title">বিভাগভিত্তিক গড়</h2>

      <div className="mt-5 space-y-4">
        {categoryStats.map((stat) => (
          <div key={stat.key}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold text-text">{stat.labelBn}</h3>
              <p className="text-sm tabular-nums text-muted">
                {stat.averagePoints !== undefined && stat.maxPoints !== undefined
                  ? `${toBanglaNumber(stat.averagePoints)}/${toBanglaNumber(stat.maxPoints)} পয়েন্ট`
                  : `${toBanglaNumber(stat.completedDays)}/${toBanglaNumber(stat.totalDays)} দিন`}
                {" · "}
                <strong className="text-accent">{toBanglaNumber(stat.percent)}%</strong>
              </p>
            </div>
            <div
              className="progress-track mt-2"
              role="progressbar"
              aria-label={stat.labelBn}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={stat.percent}
            >
              <div
                className="progress-fill"
                style={{ width: `${Math.min(100, stat.percent)}%` }}
              />
            </div>
            <p className="mt-1.5 text-[13px] text-text-3">{stat.subtitleBn}</p>
          </div>
        ))}
      </div>
    </section>
  );
});
