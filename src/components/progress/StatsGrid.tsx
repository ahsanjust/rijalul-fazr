import { memo } from "react";
import { Award, CalendarCheck, Flame, RotateCcw } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { MAX_DAILY_POINTS } from "@/types/amal";

interface StatsGridProps {
  monthlyAveragePoints: number;
  monthlyAveragePercent: number;
  monthlyTotalPoints: number;
  monthlyQazaCount: number;
  fullDaysCount: number;
  loggedDaysCount: number;
}

export const StatsGrid = memo(function StatsGrid({
  monthlyAveragePoints,
  monthlyAveragePercent,
  monthlyTotalPoints,
  monthlyQazaCount,
  fullDaysCount,
  loggedDaysCount,
}: StatsGridProps) {
  const tiles = [
    {
      label: "মাসিক গড়",
      value: `${toBanglaNumber(monthlyAveragePoints)}/${toBanglaNumber(
        MAX_DAILY_POINTS
      )}`,
      sub: `${toBanglaNumber(monthlyAveragePercent)}% দৈনিক স্কোর`,
      subClass: "text-accent font-semibold",
      icon: Flame,
      iconClass: "bg-accent-soft text-accent",
    },
    {
      label: "হিসাব রাখা দিন",
      value: `${toBanglaNumber(loggedDaysCount)} দিন`,
      sub: `পূর্ণ ৫ ওয়াক্ত: ${toBanglaNumber(fullDaysCount)} দিন`,
      subClass: "text-muted",
      icon: CalendarCheck,
      iconClass: "bg-success-bg text-success",
    },
    {
      label: "মাসিক মোট পয়েন্ট",
      value: `${toBanglaNumber(monthlyTotalPoints)}`,
      sub: `প্রতিদিন সর্বোচ্চ ${toBanglaNumber(MAX_DAILY_POINTS)}`,
      subClass: "text-muted",
      icon: Award,
      iconClass: "bg-accent-soft text-accent",
    },
    {
      label: "কাজা নামাজ",
      value: `${toBanglaNumber(monthlyQazaCount)} ওয়াক্ত`,
      sub: monthlyQazaCount === 0 ? "মাশাআল্লাহ, শূন্য কাজা" : "এই মাসের হিসাবে",
      subClass: monthlyQazaCount > 0 ? "text-warning font-medium" : "text-accent",
      icon: RotateCcw,
      iconClass:
        monthlyQazaCount > 0
          ? "bg-warning-bg text-warning"
          : "bg-surface-2 text-muted",
    },
  ];

  return (
    <section aria-labelledby="monthly-summary-heading">
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2 id="monthly-summary-heading" className="text-base font-semibold tracking-tight text-text sm:text-lg">
          মাসিক সারসংক্ষেপ
        </h2>
      </div>
      <dl className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3">
        {tiles.map((tile) => {
          const TileIcon = tile.icon;
          return (
            <div
              key={tile.label}
              className="surface rounded-2xl p-3.5 transition-colors sm:p-4"
            >
              <dt className="flex items-center gap-2 text-[12px] font-medium text-text-3">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${tile.iconClass}`}
                >
                  <TileIcon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <span className="truncate">{tile.label}</span>
              </dt>
              <dd className="mt-2 text-lg font-semibold tabular-nums text-text sm:mt-2.5 sm:text-2xl">
                {tile.value}
              </dd>
              <dd className={`mt-0.5 text-[11px] tabular-nums sm:text-[12px] ${tile.subClass}`}>
                {tile.sub}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
});
