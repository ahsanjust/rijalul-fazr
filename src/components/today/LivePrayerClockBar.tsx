"use client";

import { memo, useEffect, useState } from "react";
import { Clock, Hourglass, MapPin } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { ActivePrayerInfo, getActivePrayerInfo } from "@/lib/prayerTimes";
import { PRAYER_METADATA } from "@/types/amal";

/**
 * Isolated 1-second live prayer timer and Dhaka clock bar inside TodayHeader.
 * Kept in its own component so second-level ticks only re-render this small bar.
 */
export const LivePrayerClockBar = memo(function LivePrayerClockBar() {
  const [prayerInfo, setPrayerInfo] = useState<ActivePrayerInfo | null>(null);

  useEffect(() => {
    const refresh = () => setPrayerInfo(getActivePrayerInfo(new Date()));
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, []);

  if (!prayerInfo) {
    return (
      <div className="mt-3.5 h-[116px] animate-pulse rounded-2xl border border-white/12 bg-[#051e13]/70" />
    );
  }

  const isUrgent =
    prayerInfo.currentKey !== null && prayerInfo.secondsRemaining <= 600;
  const isEndingSoon =
    prayerInfo.currentKey !== null &&
    !isUrgent &&
    prayerInfo.secondsRemaining <= 1200;

  const countdownBoxClass = isUrgent
    ? "border-rose-200/45 bg-rose-500/20 text-rose-50"
    : isEndingSoon
      ? "border-amber-200/45 bg-amber-400/20 text-amber-50"
      : "border-white/20 bg-white/15 text-amber-100";

  const barFillClass = isUrgent
    ? "bg-rose-300"
    : isEndingSoon
      ? "bg-amber-300"
      : "bg-emerald-300";

  return (
    <div className="mt-3.5 rounded-2xl border border-white/12 bg-[#051e13]/75 px-3 py-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.24)] backdrop-blur-md sm:px-4 sm:py-3">
      {/* Top Row: Location + Live Current Time | Dynamic Second-by-Second Countdown */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-50">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-amber-200" />
              যশোর · {prayerInfo.currentLabelBn}
            </span>
            <span className="text-[11px] text-emerald-100/80">
              ({prayerInfo.currentPeriodNoteBn})
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-50">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-300" />
            </span>
            <Clock className="h-3 w-3 shrink-0 text-emerald-200" />
            <span className="tabular-nums">
              এখন: {prayerInfo.currentClockBn}
            </span>
          </div>
        </div>

        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-1.5 sm:justify-end ${countdownBoxClass}`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-medium opacity-95">
            <Hourglass className="h-3.5 w-3.5 shrink-0" />
            <span>{prayerInfo.countdownTitleBn}</span>
          </div>
          <span className="text-base font-bold tracking-wider text-white tabular-nums sm:text-lg">
            {prayerInfo.countdownHmsBn}
          </span>
        </div>
      </div>

      {/* Slim Waqt Remaining Progress Bar */}
      <div className="mt-2.5">
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/20">
          <div
            className={`h-full rounded-full transition-[width] duration-700 ease-linear ${barFillClass}`}
            style={{ width: `${prayerInfo.waqtRemainingPercent}%` }}
          />
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-emerald-100/80">
          <span>চলমান ওয়াক্তের সময় বাকি</span>
          <span className="font-semibold tabular-nums">
            {toBanglaNumber(prayerInfo.waqtRemainingPercent)}% বাকি · পরবর্তী{" "}
            {prayerInfo.nextLabelBn} {prayerInfo.nextTimeBn}
          </span>
        </div>
      </div>

      {/* Compact 5-Waqt Schedule Grid */}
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
              <p className="mt-0.5 text-[11px] font-bold leading-none tabular-nums">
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
  );
});
