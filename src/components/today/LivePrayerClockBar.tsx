"use client";

import { memo, useEffect, useState } from "react";
import {
  ChevronDown,
  MapPin,
  MoonStar,
  Sun,
  Sunrise,
  Sunset,
} from "lucide-react";
import { SmoothCollapse } from "@/components/ui";
import { toBanglaNumber } from "@/lib/scoring";
import { ActivePrayerInfo, getActivePrayerInfo } from "@/lib/prayerTimes";
import { PRAYER_METADATA, type PrayerName } from "@/types/amal";

function getCelestialVisual(currentKey: PrayerName | null) {
  switch (currentKey) {
    case "fajr":
      return {
        Icon: Sunrise,
        cardTint: "bg-gradient-to-br from-amber-500/10 via-transparent to-emerald-500/10",
        badgeClass: "bg-warning-bg text-warning",
      };
    case "dhuhr":
      return {
        Icon: Sun,
        cardTint: "bg-gradient-to-br from-emerald-500/10 via-transparent to-amber-400/10",
        badgeClass: "bg-accent-soft text-accent",
      };
    case "asr":
      return {
        Icon: Sun,
        cardTint: "bg-gradient-to-br from-amber-500/12 via-transparent to-transparent",
        badgeClass: "bg-warning-bg text-warning",
      };
    case "maghrib":
      return {
        Icon: Sunset,
        cardTint: "bg-gradient-to-br from-amber-600/14 via-rose-500/6 to-transparent",
        badgeClass: "bg-warning-bg text-warning",
      };
    case "isha":
      return {
        Icon: MoonStar,
        cardTint: "bg-gradient-to-br from-emerald-600/10 via-sky-500/8 to-transparent",
        badgeClass: "bg-accent-soft text-accent",
      };
    default:
      return {
        Icon: Sun,
        cardTint: "bg-gradient-to-br from-amber-400/10 via-sky-500/5 to-transparent",
        badgeClass: "bg-warning-bg text-warning",
      };
  }
}

export const LivePrayerClockBar = memo(function LivePrayerClockBar() {
  const [prayerInfo, setPrayerInfo] = useState<ActivePrayerInfo | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);

  useEffect(() => {
    const refresh = () => setPrayerInfo(getActivePrayerInfo(new Date()));
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, []);

  if (!prayerInfo) {
    return (
      <div
        className="h-20 animate-pulse"
        aria-label="ওয়াক্তের সময় লোড হচ্ছে"
      />
    );
  }

  const endingSoon =
    prayerInfo.currentKey !== null && prayerInfo.secondsRemaining <= 1200;
  const urgent =
    prayerInfo.currentKey !== null && prayerInfo.secondsRemaining <= 600;
  const { Icon: CelestialIcon, cardTint, badgeClass } = getCelestialVisual(
    prayerInfo.currentKey
  );

  return (
    <section
      className="pt-0 lg:border-t lg:border-border lg:pt-5"
      aria-label="যশোরের লাইভ ওয়াক্ত সময়সূচি"
    >
      {/* Mobile celestial hero prayer card */}
      <div className={`surface rounded-2xl p-3.5 ${cardTint} lg:hidden`}>
        <button
          type="button"
          onClick={() => setScheduleOpen((prev) => !prev)}
          aria-expanded={scheduleOpen}
          aria-controls="mobile-waqt-schedule"
          className="flex min-h-10 w-full items-center justify-between gap-2.5 text-left"
        >
          <span className="flex min-w-0 items-center gap-2.5">
            <span
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${badgeClass}`}
            >
              <CelestialIcon className="h-4.5 w-4.5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[14px] font-semibold text-text">
                {prayerInfo.currentLabelBn}
              </span>
              <span className="block truncate text-[11px] text-muted">
                {prayerInfo.currentPeriodNoteBn}
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-2">
            <span className="text-right">
              <span
                className={`block text-[13px] font-semibold tabular-nums ${
                  urgent
                    ? "text-danger"
                    : endingSoon
                      ? "text-warning"
                      : "text-text"
                }`}
                aria-live="off"
              >
                {prayerInfo.countdownHmsBn}
              </span>
              <span className="block text-[10px] text-text-3">
                পরবর্তী: {prayerInfo.nextLabelBn} {prayerInfo.nextTimeBn}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-muted transition-transform duration-300 ${
                scheduleOpen ? "rotate-180 text-accent" : ""
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        <div
          className="progress-track mt-1.5"
          role="progressbar"
          aria-label={`${prayerInfo.currentLabelBn} ওয়াক্তের ${toBanglaNumber(prayerInfo.waqtRemainingPercent)}% সময় বাকি`}
          aria-valuenow={prayerInfo.waqtRemainingPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-fill"
            style={{ width: `${prayerInfo.waqtRemainingPercent}%` }}
          />
        </div>

        <SmoothCollapse open={scheduleOpen} id="mobile-waqt-schedule">
          <div className="pt-2.5">
            <div className="space-y-2 border-t border-border/60 pt-2.5">
              <div className="flex items-center justify-between text-[12px] text-text-3">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <MapPin className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  যশোর · {prayerInfo.currentClockBn}
                </span>
                <span>{prayerInfo.countdownTitleBn}</span>
              </div>
              <dl className="grid grid-cols-5 gap-1.5">
                {PRAYER_METADATA.map((meta) => {
                  const active =
                    prayerInfo.currentKey === meta.key ||
                    prayerInfo.nextKey === meta.key;
                  return (
                    <div
                      key={meta.key}
                      className={`rounded-lg border px-1.5 py-1.5 text-center ${
                        active
                          ? "border-accent-line bg-accent-soft text-accent"
                          : "border-border bg-surface-2 text-muted"
                      }`}
                    >
                      <dt className="text-[11px] font-medium">{meta.labelBn}</dt>
                      <dd className="mt-0.5 text-[12px] font-semibold tabular-nums">
                        {prayerInfo.formattedTimes[meta.key]}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>
        </SmoothCollapse>
      </div>

      {/* Desktop full rail readout */}
      <div className={`hidden rounded-2xl border border-border p-3.5 ${cardTint} lg:block`}>
        <div className="flex items-center justify-between gap-2 text-[12px] tracking-wider text-text-3">
          <span className="flex items-center gap-2">
            <span
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${badgeClass}`}
            >
              <CelestialIcon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="tabular-nums">
              যশোর · {prayerInfo.currentClockBn}
            </span>
          </span>
          <span
            className={`shrink-0 text-[13px] font-semibold tabular-nums ${
              urgent
                ? "text-danger"
                : endingSoon
                  ? "text-warning"
                  : "text-muted"
            }`}
            aria-live="off"
          >
            {prayerInfo.countdownHmsBn}
          </span>
        </div>

        <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <p className="text-[15px] font-semibold text-text">
            {prayerInfo.nextLabelBn}:{" "}
            <span className="tabular-nums text-accent">
              {prayerInfo.nextTimeBn}
            </span>
          </p>
          <span className="text-[12px] text-text-3">
            {prayerInfo.countdownTitleBn}
          </span>
        </div>

        <div
          className="progress-track mt-2.5"
          role="progressbar"
          aria-label={`${prayerInfo.currentLabelBn} ওয়াক্তের ${toBanglaNumber(prayerInfo.waqtRemainingPercent)}% সময় বাকি`}
          aria-valuenow={prayerInfo.waqtRemainingPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="progress-fill"
            style={{ width: `${prayerInfo.waqtRemainingPercent}%` }}
          />
        </div>

        <div className="mt-1 border-t border-border/70 pt-1">
          <button
            type="button"
            onClick={() => setScheduleOpen((prev) => !prev)}
            aria-expanded={scheduleOpen}
            aria-controls="desktop-waqt-schedule"
            className="flex min-h-9 w-full items-center justify-between text-left text-[13px] font-medium text-muted transition-colors hover:text-text"
          >
            <span>ওয়াক্তের পূর্ণ সময়সূচি</span>
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-300 ${
                scheduleOpen ? "rotate-180 text-accent" : ""
              }`}
              aria-hidden="true"
            />
          </button>
          <SmoothCollapse open={scheduleOpen} id="desktop-waqt-schedule">
            <div className="pt-1">
              <dl className="space-y-1.5 border-t border-border/60 pt-2">
                {PRAYER_METADATA.map((meta) => {
                  const active =
                    prayerInfo.currentKey === meta.key ||
                    prayerInfo.nextKey === meta.key;
                  return (
                    <div
                      key={meta.key}
                      className={`flex items-center justify-between py-0.5 text-[13px] ${
                        active ? "font-semibold text-accent" : "text-muted"
                      }`}
                    >
                      <dt>{meta.labelBn}</dt>
                      <dd className="tabular-nums">
                        {prayerInfo.formattedTimes[meta.key]}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </SmoothCollapse>
        </div>
      </div>
    </section>
  );
});
