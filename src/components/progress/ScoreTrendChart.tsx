"use client";

import { memo, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { formatBanglaDateHeader, toBanglaNumber } from "@/lib/scoring";
import { MAX_DAILY_POINTS, MonthlyProgressAnalytics } from "@/types/amal";

interface ScoreTrendChartProps {
  month: string;
  todayStr: string;
  days: MonthlyProgressAnalytics["days"];
  recentSevenDays?: MonthlyProgressAnalytics["recentSevenDays"];
}

type TrendRange = "7d" | "month";

function formatShortDayBn(dateStr: string): string {
  const day = Number(dateStr.slice(8, 10));
  return toBanglaNumber(day);
}

export const ScoreTrendChart = memo(function ScoreTrendChart({
  month,
  todayStr,
  days,
  recentSevenDays,
}: ScoreTrendChartProps) {
  const [range, setRange] = useState<TrendRange>("7d");
  const [activeDate, setActiveDate] = useState<string | null>(null);

  const currentMonth = todayStr.slice(0, 7);
  const elapsedLimitDate =
    month === currentMonth ? todayStr : days[days.length - 1]?.date ?? todayStr;

  const visibleDays = useMemo(() => {
    if (range === "7d") {
      if (
        month === currentMonth &&
        recentSevenDays &&
        recentSevenDays.length === 7
      ) {
        return recentSevenDays;
      }
      const upToCutoff = days.filter((d) => d.date <= elapsedLimitDate);
      if (upToCutoff.length === 0) return days.slice(0, 7);
      if (upToCutoff.length < 7) return days.slice(0, 7);
      return upToCutoff.slice(-7);
    }

    return days;
  }, [currentMonth, days, elapsedLimitDate, month, range, recentSevenDays]);

  const activeDay = useMemo(() => {
    if (activeDate) {
      return visibleDays.find((d) => d.date === activeDate) ?? null;
    }
    const logged = visibleDays.filter((d) => d.points > 0);
    return logged[logged.length - 1] ?? visibleDays[0] ?? null;
  }, [activeDate, visibleDays]);

  const peakPoints = useMemo(() => {
    let max = 0;
    for (const d of visibleDays) {
      if (d.points > max) max = d.points;
    }
    return max;
  }, [visibleDays]);

  return (
    <section className="mb-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
            <BarChart3 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-[#1a241d]">
              দৈনিক পয়েন্টের ধারা
            </h2>
            <p className="text-xs text-[#667068]">
              সর্বোচ্চ {toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্টের স্কেলে প্রতিদিনের চিত্র
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-[#ebe6da] bg-[#faf8f3] p-0.5 text-xs">
            {(
              [
                { id: "7d", label: "৭ দিন" },
                { id: "month", label: "পুরো মাস" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setRange(opt.id);
                  setActiveDate(null);
                }}
                aria-pressed={range === opt.id}
                className={`min-h-[32px] rounded-full px-3.5 py-1 font-semibold transition-colors ${
                  range === opt.id
                    ? "bg-[#0e5b3a] text-white shadow-xs"
                    : "text-[#667068] hover:text-[#1a241d]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selected Day Info Pill */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#ebe6da] bg-[#faf8f3] px-3 py-2 text-xs">
        {activeDay ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#1a241d]">
              {formatBanglaDateHeader(activeDay.date, todayStr).dateBn}
            </span>
            <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[11px] font-bold text-[#0e5b3a]">
              {toBanglaNumber(activeDay.points)}/{toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট (
              {toBanglaNumber(activeDay.score)}%)
            </span>
            <span className="text-[#667068]">
              {toBanglaNumber(activeDay.completedCount)}/৫ ওয়াক্ত
            </span>
          </div>
        ) : (
          <span className="text-[#667068]">কোনো তথ্য নেই</span>
        )}
        <span className="text-[11px] font-semibold text-[#667068]">
          এই পর্বে সর্বোচ্চ: {toBanglaNumber(peakPoints)}/{toBanglaNumber(MAX_DAILY_POINTS)}
        </span>
      </div>

      {/* Responsive Bar Chart */}
      <div className="mt-4 pt-2">
        <div className="relative ml-6 h-36 border-b border-[#e8e3d7]">
          {/* Mathematically aligned horizontal guide lines (45 = 100%, 30 = 66.7%, 15 = 33.3%) */}
          {[45, 30, 15].map((mark) => (
            <div
              key={mark}
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#e8e3d7]"
              style={{ bottom: `${(mark / MAX_DAILY_POINTS) * 100}%` }}
            >
              <span className="absolute -left-6 -top-2 w-5 text-right text-[10px] font-medium text-[#667068]">
                {toBanglaNumber(mark)}
              </span>
            </div>
          ))}

          <div className="relative flex h-full items-end gap-1 sm:gap-1.5">
            {visibleDays.map((day) => {
              const isFuture = day.date > todayStr;
              const rawPct = (day.points / MAX_DAILY_POINTS) * 100;
              const heightStyle =
                day.points > 0
                  ? `${Math.max(4, rawPct).toFixed(1)}%`
                  : isFuture
                    ? "3px"
                    : "4px";
              const isSelected = activeDay?.date === day.date;
              const isPerfect = day.points >= MAX_DAILY_POINTS;

              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setActiveDate(day.date)}
                  onMouseEnter={() => setActiveDate(day.date)}
                  aria-label={`${formatBanglaDateHeader(day.date, todayStr).dateBn} — ${toBanglaNumber(day.points)} পয়েন্ট`}
                  className="group flex h-full min-w-0 flex-1 items-end justify-center focus:outline-none"
                >
                  <div
                    className={`w-full max-w-[28px] rounded-t-md transition-all duration-200 ${
                      isFuture
                        ? "bg-[#efeae0] opacity-45"
                        : day.points === 0
                          ? "bg-[#efeae0]"
                          : isPerfect
                            ? "bg-[#c59b27]"
                            : "bg-[#0e5b3a] group-hover:bg-[#14744b]"
                    } ${
                      isSelected && !isFuture
                        ? "ring-2 ring-[#c59b27]/70 ring-offset-1 ring-offset-white"
                        : ""
                    }`}
                    style={{ height: heightStyle }}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* X-Axis Day Numbers */}
        <div className="ml-6 flex gap-1 pt-1 sm:gap-1.5">
          {visibleDays.map((day, idx) => {
            const isFuture = day.date > todayStr;
            const isSelected = activeDay?.date === day.date;
            const showLabel =
              range === "7d" ||
              idx === 0 ||
              idx === visibleDays.length - 1 ||
              (idx + 1) % 5 === 0;

            return (
              <span
                key={day.date}
                className={`min-w-0 flex-1 text-center text-[10px] font-semibold leading-4 ${
                  isSelected
                    ? "text-[#0e5b3a]"
                    : isFuture
                      ? "text-[#667068]/50"
                      : "text-[#667068]"
                }`}
              >
                {showLabel ? formatShortDayBn(day.date) : ""}
              </span>
            );
          })}
        </div>
      </div>
    </section>
  );
});
