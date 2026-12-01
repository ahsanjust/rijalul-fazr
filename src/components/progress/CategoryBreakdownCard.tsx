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
    <section className="surface section">
      <h2 className="section-title">বিভাগভিত্তিক গড়</h2>
      <p className="section-description">নামাজ ও দৈনিক নফল আমলের তুলনা</p>
      <div className="mt-6 space-y-5">
        {categoryStats.map((stat) => (
          <div key={stat.key}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold">{stat.labelBn}</h3>
              <p className="text-sm text-muted">
                {stat.averagePoints !== undefined && stat.maxPoints !== undefined
                  ? `${toBanglaNumber(stat.averagePoints)}/${toBanglaNumber(stat.maxPoints)} পয়েন্ট`
                  : `${toBanglaNumber(stat.completedDays)}/${toBanglaNumber(stat.totalDays)} দিন`}
                {" · "}<strong className="text-text">{toBanglaNumber(stat.percent)}%</strong>
              </p>
            </div>
            <div className="progress-track mt-2" role="progressbar" aria-label={stat.labelBn} aria-valuemin={0} aria-valuemax={100} aria-valuenow={stat.percent}>
              <div className="progress-fill" style={{ width: `${Math.min(100, stat.percent)}%` }} />
            </div>
            <p className="mt-2 text-sm text-muted">{stat.subtitleBn}</p>
          </div>
        ))}
      </div>
    </section>
  );
});
