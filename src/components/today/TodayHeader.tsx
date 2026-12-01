"use client";

import { memo, useEffect, useState } from "react";
import { Clock, HelpCircle, MapPin } from "lucide-react";
import {
  formatBanglaDateHeader,
  formatBanglaHijriDate,
  getSevenDayStrip,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  ActivePrayerInfo,
  formatMinutesRemainingBn,
  getActivePrayerInfo,
} from "@/lib/prayerTimes";
import { MAX_DAILY_POINTS, PRAYER_METADATA } from "@/types/amal";
import { ScoringGuideModal } from "@/components/ScoringGuideModal";

interface TodayHeaderProps {
  todayStr: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  completedCount: number;
  dailyPoints: number;
  dailyScore: number;
  weekCounts: Record<string, number>;
  userName?: string;
}

function getGreetingFirstName(fullName?: string): string {
  const trimmed = (fullName ?? "").trim();
  if (!trimmed) return "";
  const firstPart = trimmed.split(/\s+/)[0] ?? "";
  return firstPart.slice(0, 20);
}

function getMotivationLine(points: number): string {
  if (points >= MAX_DAILY_POINTS) {
    return "আলহামদুলিল্লাহ! আজকের পূর্ণ ৪৫ পয়েন্ট অর্জিত হয়েছে";
  }
  if (points >= 30) {
    return "মাশাআল্লাহ, দারুণ অগ্রগতি — বাকি আমলগুলো পূর্ণ করুন";
  }
  if (points > 0) {
    return "ভালো শুরু, বারাকাল্লাহু ফীকুম";
  }
  return "বিসমিল্লাহ — আজকের ৫ ওয়াক্ত ও আমলের হিসাব";
}

export const TodayHeader = memo(function TodayHeader({
  todayStr,
  selectedDate,
  onSelectDate,
  completedCount,
  dailyPoints,
  dailyScore,
  weekCounts,
  userName,
}: TodayHeaderProps) {
  const [guideOpen, setGuideOpen] = useState(false);
  const [prayerInfo, setPrayerInfo] = useState<ActivePrayerInfo | null>(null);

  useEffect(() => {
    const refresh = () => setPrayerInfo(getActivePrayerInfo(new Date()));
    refresh();
    const id = setInterval(refresh, 30_000);
    return () => clearInterval(id);
  }, []);

  if (!todayStr || !selectedDate) {
    return (
      <header className="islamic-pattern-bg rounded-b-[2rem] px-4 pt-5 pb-5 text-white shadow-sm sm:px-5 sm:pt-6 lg:mx-4 lg:mt-4 lg:rounded-3xl">
        <div className="h-36 animate-pulse rounded-2xl bg-white/10" />
      </header>
    );
  }

  const dateHeader = formatBanglaDateHeader(selectedDate, todayStr);
  const hijriDate = formatBanglaHijriDate(selectedDate);
  const strip = getSevenDayStrip(todayStr);
  const firstName = getGreetingFirstName(userName);

  const radius = 28;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, dailyScore));
  const clampedPoints = Math.max(0, Math.min(MAX_DAILY_POINTS, dailyPoints));
  const strokeDashoffset =
    circumference - (clampedScore / 100) * circumference;

  return (
    <header className="islamic-pattern-bg rounded-b-[2rem] px-4 pt-5 pb-4 text-white shadow-sm sm:px-5 sm:pt-6 sm:pb-5 lg:mx-4 lg:mt-4 lg:rounded-3xl">
      <div className="flex items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-50">
              রিজালুল-ফজর · JUST IKSS
            </span>
            <span className="inline-flex items-center rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-50">
              {toBanglaNumber(completedCount)}/৫ ওয়াক্ত
            </span>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-50 transition-colors hover:bg-white/25"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              নিয়মাবলি
            </button>
          </div>
          {firstName && (
            <p className="mt-2 text-xs font-semibold text-amber-200/95">
              আসসালামু আলাইকুম, {firstName}
            </p>
          )}
          <div
            className={`${firstName ? "mt-0.5" : "mt-2"} flex flex-wrap items-center gap-2`}
          >
            <h1 className="text-xl font-bold leading-tight sm:text-2xl">
              {dateHeader.isToday ? "আজ, " : ""}
              {dateHeader.weekdayBn}
            </h1>
            {!dateHeader.isToday && (
              <button
                type="button"
                onClick={() => onSelectDate(todayStr)}
                className="inline-flex min-h-[28px] items-center rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/25"
              >
                আজকে ফিরুন
              </button>
            )}
          </div>
          <p className="mt-0.5 text-[13px] leading-snug text-emerald-100/95 sm:text-sm">
            {dateHeader.dateBn}
          </p>
          {hijriDate ? (
            <p className="mt-0.5 text-[11px] leading-snug text-emerald-100/80">
              {hijriDate}
            </p>
          ) : null}
          <p className="mt-2 text-xs text-emerald-100/90">
            {getMotivationLine(clampedPoints)}
          </p>
        </div>

        {/* Circular Progress Ring matching Muslim Bangla Today screen */}
        <div className="relative flex h-[74px] w-[74px] shrink-0 items-center justify-center rounded-full bg-white/10 sm:h-[84px] sm:w-[84px]">
          <svg
            className="h-[74px] w-[74px] -rotate-90 sm:h-[84px] sm:w-[84px]"
            viewBox="0 0 72 72"
          >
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
            <span className="text-[15px] font-bold leading-none sm:text-base">
              {toBanglaNumber(clampedScore)}%
            </span>
            <span className="mt-1 text-[10px] font-semibold text-emerald-100 sm:text-[11px]">
              {toBanglaNumber(clampedPoints)}/{toBanglaNumber(MAX_DAILY_POINTS)}
            </span>
          </div>
        </div>
      </div>

      {/* Live Jashore / JUST Prayer Schedule Bar */}
      {prayerInfo && (
        <div className="mt-3.5 rounded-2xl border border-white/15 bg-white/10 px-3 py-2.5 backdrop-blur-sm sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-50">
                <MapPin className="h-3.5 w-3.5 text-amber-200" />
                যশোর: {prayerInfo.currentLabelBn}
              </span>
              <span className="text-[11px] text-emerald-100/80">
                ({prayerInfo.currentPeriodNoteBn})
              </span>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-100">
              <Clock className="h-3 w-3 shrink-0" />
              <span>
                পরবর্তী {prayerInfo.nextLabelBn} {prayerInfo.nextTimeBn} · আর{" "}
                {formatMinutesRemainingBn(prayerInfo.minutesRemaining)}
              </span>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-5 gap-1 border-t border-white/10 pt-2">
            {PRAYER_METADATA.map((m) => {
              const isCurrent = prayerInfo.currentKey === m.key;
              const isNext = prayerInfo.nextKey === m.key;
              return (
                <div
                  key={m.key}
                  className={`rounded-lg px-1 py-1.5 text-center transition-colors ${
                    isCurrent
                      ? "bg-white/20 text-white ring-1 ring-white/35"
                      : isNext
                        ? "border border-amber-200/35 bg-amber-300/10 text-amber-100"
                        : "text-emerald-100/85"
                  }`}
                >
                  <p className="text-[10px] font-medium leading-tight opacity-90">
                    {m.labelBn}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold leading-none">
                    {prayerInfo.formattedTimes[m.key]}
                  </p>
                  {isCurrent ? (
                    <p className="mt-1 text-[9px] font-bold leading-none text-emerald-100">
                      চলমান
                    </p>
                  ) : isNext ? (
                    <p className="mt-1 text-[9px] font-bold leading-none text-amber-200">
                      পরবর্তী
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 7-Day Date Strip */}
      <div className="mt-4 grid grid-cols-7 gap-1 sm:mt-4 sm:gap-1.5">
        {strip.map((day) => {
          const isSelected = day.date === selectedDate;
          const countForDay = weekCounts[day.date] ?? 0;

          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelectDate(day.date)}
              className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl py-1.5 transition-colors active:scale-95 sm:rounded-2xl sm:py-2 ${
                isSelected
                  ? "bg-white text-[#0e5b3a] shadow-sm"
                  : "text-emerald-50/90 hover:bg-white/10"
              }`}
            >
              <span className="text-[10px] font-medium opacity-85 sm:text-[11px]">
                {day.dayShortBn}
              </span>
              <span
                className={`mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold sm:mt-1 sm:h-8 sm:w-8 sm:text-sm ${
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
      {guideOpen && <ScoringGuideModal onClose={() => setGuideOpen(false)} />}
    </header>
  );
});
