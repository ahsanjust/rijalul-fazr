"use client";

import { memo, useMemo, useState } from "react";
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
    return (
      logged[logged.length - 1] ??
      visibleDays.find((d) => d.date === todayStr) ??
      visibleDays[visibleDays.length - 1] ??
      null
    );
  }, [activeDate, todayStr, visibleDays]);

  const peakPoints = useMemo(() => {
    let max = 0;
    for (const d of visibleDays) {
      if (d.points > max) max = d.points;
    }
    return max;
  }, [visibleDays]);

  const isMonth = range === "month";

  return (
    <section className="surface rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow mb-1">
            <span className="eyebrow-rule" aria-hidden="true" />
            <span>সর্বোচ্চ {toBanglaNumber(MAX_DAILY_POINTS)} পয়েন্ট</span>
          </p>
          <h2 className="section-title">দৈনিক পয়েন্টের ধারা</h2>
        </div>

        <div className="segmented-rail text-sm">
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
              className="segmented-tab min-h-9 px-3 text-[12px] whitespace-nowrap"
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Day Info Pill */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-xl border border-border bg-surface-2 px-3.5 py-2.5 text-[13px]">
        {activeDay ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-text">
              {formatBanglaDateHeader(activeDay.date, todayStr).dateBn}
            </span>
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-[12px] font-semibold tabular-nums text-accent">
              {toBanglaNumber(activeDay.points)}/{toBanglaNumber(MAX_DAILY_POINTS)}{" "}
              পয়েন্ট ({toBanglaNumber(activeDay.score)}%)
            </span>
            <span className="text-[12px] text-muted tabular-nums">
              {toBanglaNumber(activeDay.completedCount)}/৫ ওয়াক্ত
            </span>
          </div>
        ) : (
          <span className="text-muted">কোনো তথ্য নেই</span>
        )}
        <span className="shrink-0 text-[12px] font-medium tabular-nums text-text-3">
          সর্বোচ্চ: {toBanglaNumber(peakPoints)}/{toBanglaNumber(MAX_DAILY_POINTS)}
        </span>
      </div>

      {/* Responsive Bar Chart — fits 100% width cleanly on both mobile & desktop */}
      <div
        className="mt-4 pt-2"
        aria-label="পয়েন্টের চার্ট"
      >
        <div className="relative ml-7 h-32 border-b border-border sm:h-36">
          {[45, 30, 15].map((mark) => (
            <div
              key={mark}
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-border"
              style={{ bottom: `${(mark / MAX_DAILY_POINTS) * 100}%` }}
            >
              <span className="absolute -left-7 -top-2.5 w-6 text-right text-[11px] font-medium tabular-nums text-text-3">
                {toBanglaNumber(mark)}
              </span>
            </div>
          ))}

          <div
            className={`relative flex h-full items-end ${
              isMonth ? "gap-[2px] sm:gap-1" : "gap-1.5 sm:gap-2"
            }`}
          >
            {visibleDays.map((day) => {
              const isFuture = day.date > todayStr;
              const rawPct = (day.points / MAX_DAILY_POINTS) * 100;
              const heightStyle =
                day.points > 0
                  ? `${Math.max(6, rawPct).toFixed(1)}%`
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
                  className="group flex h-full min-w-0 min-h-0 flex-1 items-end justify-center focus-visible:outline-2 focus-visible:outline-accent"
                  style={{ minWidth: 0 }}
                >
                  <div
                    className={`w-full rounded-t-sm transition-all duration-200 sm:rounded-t-md ${
                      isMonth ? "max-w-[16px]" : "max-w-[30px]"
                    } ${
                      isFuture
                        ? "bg-surface-muted opacity-40"
                        : day.points === 0
                          ? isSelected
                            ? "bg-accent/60"
                            : "bg-surface-muted"
                          : isPerfect
                            ? "bg-warning"
                            : "bg-accent group-hover:opacity-85"
                    } ${
                      isSelected && !isFuture && day.points > 0
                        ? "ring-2 ring-accent ring-offset-1 ring-offset-surface"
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
        <div
          className={`ml-7 flex pt-1.5 ${
            isMonth ? "gap-[2px] sm:gap-1" : "gap-1.5 sm:gap-2"
          }`}
        >
          {visibleDays.map((day, idx) => {
            const isFuture = day.date > todayStr;
            const isSelected = activeDay?.date === day.date;
            const showLabel =
              !isMonth ||
              idx === 0 ||
              idx === visibleDays.length - 1 ||
              (idx + 1) % 5 === 0;

            return (
              <span
                key={day.date}
                className={`min-w-0 flex-1 text-center text-[11px] font-medium leading-4 tabular-nums ${
                  isSelected
                    ? "font-semibold text-accent"
                    : isFuture
                      ? "text-text-3/50"
                      : "text-text-3"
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
