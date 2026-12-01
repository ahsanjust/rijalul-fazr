"use client";

import { memo } from "react";
import {
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getSevenDayStrip,
  toBanglaNumber,
} from "@/lib/scoring";

interface TodayHeaderProps {
  todayStr: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  completedCount: number;
  dailyScore: number;
  weekCounts: Record<string, number>;
}

export const TodayHeader = memo(function TodayHeader({
  todayStr,
  selectedDate,
  onSelectDate,
  completedCount,
  dailyScore,
  weekCounts,
}: TodayHeaderProps) {
  if (!todayStr || !selectedDate) {
    return (
      <header className="islamic-pattern-bg rounded-b-[2rem] px-5 pt-6 pb-5 text-white shadow-sm">
        <div className="h-36 animate-pulse rounded-2xl bg-white/10" />
      </header>
    );
  }

  const dateHeader = formatBanglaDateHeader(selectedDate, todayStr);
  const hijriDate = formatBanglaHijriDate(selectedDate);
  const strip = getSevenDayStrip(todayStr);

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, dailyScore));
  const strokeDashoffset =
    circumference - (clampedScore / 100) * circumference;

  return (
    <header className="islamic-pattern-bg rounded-b-[2rem] px-5 pt-6 pb-5 text-white shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-50">
            রিজালুল-ফজর · JUST IKSS
          </span>
          <h1 className="mt-2 text-2xl font-bold leading-tight">
            {dateHeader.isToday ? "আজ, " : ""}
            {dateHeader.weekdayBn}
          </h1>
          <p className="mt-0.5 text-sm text-emerald-100/95">
            {dateHeader.dateBn}
            {hijriDate ? (
              <span className="text-emerald-100/80"> · {hijriDate}</span>
            ) : null}
          </p>
          <p className="mt-2 text-xs text-emerald-100/90">
            বিসমিল্লাহ — আজকের ৫ ওয়াক্ত নামাজের হিসাব
          </p>
        </div>

        {/* Circular Progress Ring matching Muslim Bangla Today screen */}
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-white/10">
          <svg className="h-20 w-20 -rotate-90" viewBox="0 0 72 72">
            <circle
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="5"
            />
            <circle
              cx="36"
              cy="36"
              r={radius}
              fill="none"
              stroke="#ffffff"
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-[stroke-dashoffset] duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-base font-bold leading-none">
              {toBanglaNumber(clampedScore)}%
            </span>
            <span className="mt-1 text-[11px] text-emerald-100">
              {toBanglaNumber(completedCount)}/৫
            </span>
          </div>
        </div>
      </div>

      {/* 7-Day Date Strip */}
      <div className="mt-5 grid grid-cols-7 gap-1.5">
        {strip.map((day) => {
          const isSelected = day.date === selectedDate;
          const countForDay = weekCounts[day.date] ?? 0;

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDate(day.date)}
              className={`flex flex-col items-center rounded-2xl py-2 transition-colors active:scale-95 ${
                isSelected
                  ? "bg-white text-[#0e5b3a] shadow-sm"
                  : "text-emerald-50/90 hover:bg-white/10"
              }`}
            >
              <span className="text-[11px] font-medium opacity-85">
                {day.dayShortBn}
              </span>
              <span
                className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
                  isSelected
                    ? "bg-[#e7f3ec] text-[#0e5b3a]"
                    : countForDay === 5
                      ? "bg-emerald-400/30 text-white ring-1 ring-white/50"
                      : countForDay > 0
                        ? "bg-white/15 text-white"
                        : "bg-white/5 text-emerald-50"
                }`}
              >
                {day.dayNumBn}
              </span>
            </button>
          );
        })}
      </div>
    </header>
  );
});
