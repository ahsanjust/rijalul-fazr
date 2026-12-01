import { memo } from "react";
import { BookOpen, Landmark, ScrollText, Sparkles, Sunrise } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import type { CategoryProgressStat } from "@/types/amal";

const CATEGORY_ICONS: Record<string, typeof Landmark> = {
  salah: Landmark,
  fajr: Sunrise,
  quran_recitation: BookOpen,
  hadith_reading: ScrollText,
  nafl_prayer: Sparkles,
};

interface CategoryBreakdownCardProps {
  categoryStats: CategoryProgressStat[];
}

export const CategoryBreakdownCard = memo(function CategoryBreakdownCard({
  categoryStats,
}: CategoryBreakdownCardProps) {
  return (
    <section className="mb-card p-4 sm:p-5">
      <h2 className="text-lg font-bold text-[#1a241d]">বিভাগভিত্তিক গড়</h2>
      <p className="mt-0.5 text-xs text-[#667068]">
        নামাজ, ফজর ও দৈনিক নফল আমলের তুলনামূলক অগ্রগতি
      </p>

      <div className="mt-4 space-y-4">
        {categoryStats.map((stat) => {
          const Icon = CATEGORY_ICONS[stat.key] ?? Sparkles;
          const rightSummary =
            stat.averagePoints !== undefined && stat.maxPoints !== undefined
              ? `${toBanglaNumber(stat.averagePoints)}/${toBanglaNumber(stat.maxPoints)} পয়েন্ট`
              : `${toBanglaNumber(stat.completedDays)}/${toBanglaNumber(stat.totalDays)} দিন`;

          return (
            <div key={stat.key} className="flex items-start gap-2.5 sm:gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a] sm:h-11 sm:w-11">
                <Icon className="h-5 w-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-x-2 text-[13px] sm:text-sm">
                  <div className="min-w-0">
                    <span className="font-bold text-[#1a241d]">
                      {stat.labelBn}
                    </span>
                    <span className="ml-1.5 text-[11px] text-[#667068]">
                      · {stat.subtitleBn}
                    </span>
                  </div>
                  <span className="font-semibold text-[#667068]">
                    {rightSummary} ·{" "}
                    <span className="text-[#1a241d]">
                      {toBanglaNumber(stat.percent)}%
                    </span>
                  </span>
                </div>

                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#efeae0]">
                  <div
                    className="h-full rounded-full bg-[#0e5b3a] transition-[width] duration-300 ease-out"
                    style={{
                      width: `${Math.min(100, stat.percent)}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
});
