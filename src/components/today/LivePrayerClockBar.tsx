"use client";

import { memo, useEffect, useState } from "react";
import { MapPin } from "lucide-react";
import { toBanglaNumber } from "@/lib/scoring";
import { ActivePrayerInfo, getActivePrayerInfo } from "@/lib/prayerTimes";
import { PRAYER_METADATA } from "@/types/amal";

export const LivePrayerClockBar = memo(function LivePrayerClockBar() {
  const [prayerInfo, setPrayerInfo] = useState<ActivePrayerInfo | null>(null);

  useEffect(() => {
    const refresh = () => setPrayerInfo(getActivePrayerInfo(new Date()));
    refresh();
    const id = setInterval(refresh, 1000);
    return () => clearInterval(id);
  }, []);

  if (!prayerInfo) {
    return <div className="mt-4 h-44 animate-pulse rounded-lg bg-surface-muted" aria-label="ওয়াক্তের সময় লোড হচ্ছে" />;
  }

  const endingSoon = prayerInfo.currentKey !== null && prayerInfo.secondsRemaining <= 1200;
  const urgent = prayerInfo.currentKey !== null && prayerInfo.secondsRemaining <= 600;

  return (
    <section className="mt-4 rounded-lg border border-border bg-surface" aria-label="যশোরের লাইভ ওয়াক্ত সময়সূচি">
      <div className="px-4 py-3">
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
          যশোর · {prayerInfo.currentClockBn}
        </p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <p className="text-base font-semibold">{prayerInfo.nextLabelBn}: <span className="text-accent">{prayerInfo.nextTimeBn}</span></p>
          <p className={`text-sm tabular-nums ${urgent ? "text-danger" : endingSoon ? "text-warning" : "text-muted"}`} aria-live="off">
            {prayerInfo.countdownTitleBn}: {prayerInfo.countdownHmsBn}
          </p>
        </div>
        <div className="progress-track mt-3" role="progressbar" aria-label={`${prayerInfo.currentLabelBn} ওয়াক্তের ${toBanglaNumber(prayerInfo.waqtRemainingPercent)}% সময় বাকি`} aria-valuenow={prayerInfo.waqtRemainingPercent} aria-valuemin={0} aria-valuemax={100}>
          <div className="progress-fill" style={{ width: `${prayerInfo.waqtRemainingPercent}%` }} />
        </div>
      </div>
      <details className="border-t border-border">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm text-muted">ওয়াক্তের পূর্ণ সময়সূচি</summary>
      <dl className="grid grid-cols-5 border-t border-border">
        {PRAYER_METADATA.map((meta) => {
          const active = prayerInfo.currentKey === meta.key || prayerInfo.nextKey === meta.key;
          return (
            <div key={meta.key} className={`min-w-0 border-l border-border px-1 py-3 text-center first:border-l-0 ${active ? "bg-accent-soft" : ""}`}>
              <dt className="text-sm text-muted">{meta.labelBn}</dt>
              <dd className="mt-1 text-sm font-semibold tabular-nums">{prayerInfo.formattedTimes[meta.key]}</dd>
            </div>
          );
        })}
      </dl>
      </details>
    </section>
  );
});
