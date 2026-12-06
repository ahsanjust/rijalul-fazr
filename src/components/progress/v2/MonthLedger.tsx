"use client";

import { useMemo, useState } from "react";
import { Award, CalendarCheck, ChevronRight, Flame, ShieldAlert } from "lucide-react";
import type { AnalyticsDayDetail } from "@/app/api/analytics/route";
import { bn, fmt, prayerBn } from "@/lib/i18n/progressBn";
import { collectQazaExcused } from "@/lib/progressHelpers";
import { MonthNav, type MonthNavProps } from "./MonthNav";
import { Sheet } from "./Sheet";
import { useCountUp } from "./useProgressMotion";

export interface MonthLedgerProps {
  month: string;
  monthNav: MonthNavProps;
  loggedDays: number;
  fullDays: number;
  averagePoints: number;
  averagePercent: number;
  totalPoints: number;
  dayDetails: Record<string, AnalyticsDayDetail>;
}

export function MonthLedger({
  month,
  monthNav,
  loggedDays,
  fullDays,
  averagePoints,
  averagePercent,
  totalPoints,
  dayDetails,
}: MonthLedgerProps) {
  const [sheetOpen, setSheetOpen] = useState(false);

  const qazaExcused = useMemo(
    () => collectQazaExcused(dayDetails),
    [dayDetails]
  );

  const hasLogs = loggedDays > 0;
  const animAvg = useCountUp(averagePoints, {
    playKey: "ledger:avg",
    enabled: hasLogs,
  });
  const animDays = useCountUp(loggedDays, {
    playKey: "ledger:days",
    enabled: hasLogs,
  });
  const animTotal = useCountUp(totalPoints, {
    playKey: "ledger:total",
    enabled: hasLogs,
  });

  const avgText = fmt.num(
    Number.isInteger(averagePoints)
      ? Math.round(animAvg)
      : animAvg.toFixed(1)
  );
  const pct = Math.min(100, Math.max(0, averagePercent));
  const r = 16;
  const c = 2 * Math.PI * r;
  const dash = (pct / 100) * c;

  return (
    <section aria-label={bn.ledger.title} className="pg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="rf-display m-0 text-[20px] leading-7 font-semibold text-[var(--ink)]">
          {bn.ledger.title}
        </h2>
        <MonthNav {...monthNav} />
      </div>

      <div className="pg-ledger-grid">
        {/* 1. Monthly Average */}
        <div className="pg-ledger-tile justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="pg-ledger-label flex items-center gap-1.5">
              <Flame className="size-4 shrink-0 text-[var(--brand)]" aria-hidden="true" />
              {bn.ledger.labels.average}
            </span>
            {hasLogs ? (
              <svg
                width="26"
                height="26"
                viewBox="0 0 40 40"
                className="shrink-0"
                aria-hidden="true"
              >
                <circle
                  cx="20"
                  cy="20"
                  r={r}
                  fill="none"
                  stroke="var(--brand-tint)"
                  strokeWidth="4.5"
                />
                <circle
                  cx="20"
                  cy="20"
                  r={r}
                  fill="none"
                  stroke="var(--brand)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} ${c}`}
                  transform="rotate(-90 20 20)"
                  className="pg-donut-arc"
                />
              </svg>
            ) : null}
          </div>
          <span className="pg-ledger-value pg-num mt-2">
            {hasLogs ? bn.ledger.average(avgText) : bn.ledger.emptyValue}
          </span>
          <span className="pg-ledger-caption">
            {hasLogs
              ? bn.ledger.averageCaption(pct)
              : bn.ledger.emptyCaption}
          </span>
        </div>

        {/* 2. Logged Days */}
        <div className="pg-ledger-tile justify-between">
          <span className="pg-ledger-label flex items-center gap-1.5">
            <CalendarCheck
              className="size-4 text-[var(--brand)]"
              aria-hidden="true"
            />
            {bn.ledger.labels.loggedDays}
          </span>
          <span className="pg-ledger-value pg-num mt-2">
            {hasLogs
              ? bn.ledger.loggedDays(Math.round(animDays))
              : bn.ledger.emptyValue}
          </span>
          <span className="pg-ledger-caption">
            {hasLogs
              ? bn.ledger.loggedDaysCaption(fullDays)
              : bn.ledger.emptyCaption}
          </span>
        </div>

        {/* 3. Monthly Total Points */}
        <div className="pg-ledger-tile justify-between">
          <span className="pg-ledger-label flex items-center gap-1.5">
            <Award className="size-4 text-[var(--gold-500)]" aria-hidden="true" />
            {bn.ledger.labels.totalPoints}
          </span>
          <span className="pg-ledger-value pg-num mt-2">
            {hasLogs ? fmt.num(Math.round(animTotal)) : bn.ledger.emptyValue}
          </span>
          <span className="pg-ledger-caption">
            {hasLogs ? bn.ledger.totalPointsCaption : bn.ledger.emptyCaption}
          </span>
        </div>

        {/* 4. Qaza & Excused (clickable -> Sheet) */}
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="pg-ledger-tile pg-tile-btn justify-between"
          aria-label={`${bn.ledger.labels.qazaExcused} · ${bn.ledger.openSheetHint}`}
        >
          <span className="pg-ledger-label flex w-full items-center justify-between gap-1.5">
            <span className="flex items-center gap-1.5">
              <ShieldAlert
                className="size-4 text-[var(--kaza)]"
                aria-hidden="true"
              />
              {bn.ledger.labels.qazaExcused}
            </span>
            <ChevronRight className="size-4 shrink-0" aria-hidden="true" />
          </span>
          <span className="pg-ledger-value pg-num mt-2">
            {hasLogs
              ? bn.ledger.qaza(qazaExcused.qazaCount)
              : bn.ledger.emptyValue}
          </span>
          <span className="pg-ledger-caption">
            {hasLogs
              ? bn.ledger.qazaCaption(qazaExcused.excusedCount)
              : bn.ledger.emptyCaption}
          </span>
        </button>
      </div>

      {/* Qaza & Excused List Sheet */}
      <Sheet
        id="qaza-excused"
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={bn.ledger.sheetTitle(month)}
        closeLabel={bn.ledger.sheetClose}
      >
        {qazaExcused.entries.length === 0 ? (
          <p className="py-6 text-center text-[15px] text-[var(--ink-muted)]">
            {bn.ledger.sheetEmpty}
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-2 pt-2 p-0">
            {qazaExcused.entries.map((item) => (
              <li
                key={`${item.date}-${item.prayer}`}
                className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] px-4 py-2.5"
              >
                <div className="min-w-0">
                  <span className="block text-[16px] font-semibold text-[var(--ink)]">
                    {prayerBn[item.prayer]}
                  </span>
                  <span className="block text-[14px] text-[var(--ink-muted)]">
                    {fmt.dayMonth(item.date)} · {fmt.weekday(item.date)}
                  </span>
                </div>
                <span
                  className="pg-status-chip shrink-0"
                  data-status={item.status}
                >
                  {bn.ledger.status[item.status]}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </section>
  );
}
