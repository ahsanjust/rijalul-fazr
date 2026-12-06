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
    <section className="surface h-full rounded-2xl p-5 sm:p-6">
      <p className="eyebrow mb-1">
        <span className="eyebrow-rule" aria-hidden="true" />
        <span>নামাজ ও দৈনিক নফল</span>
      </p>
      <h2 className="section-title">বিভাগভিত্তিক গড়</h2>

      <div className="mt-4 space-y-3">
        {categoryStats.map((stat) => (
          <div
            key={stat.key}
            className="rounded-xl border border-border bg-surface-2 p-3.5"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-text">
                {stat.labelBn}
              </h3>
              <p className="text-[13px] tabular-nums text-muted">
                {stat.averagePoints !== undefined && stat.maxPoints !== undefined
                  ? `${toBanglaNumber(stat.averagePoints)}/${toBanglaNumber(stat.maxPoints)} পয়েন্ট`
                  : `${toBanglaNumber(stat.completedDays)}/${toBanglaNumber(stat.totalDays)} দিন`}
                {" · "}
                <strong className="text-accent">
                  {toBanglaNumber(stat.percent)}%
                </strong>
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
            <p className="mt-1.5 text-[12px] text-text-3">{stat.subtitleBn}</p>
          </div>
        ))}
      </div>
    </section>
  );
});
