"use client";

import { useMemo } from "react";
import type { AnalyticsDayDetail } from "@/app/api/analytics/route";
import { bn, fmt } from "@/lib/i18n/progressBn";
import { PRAYER_ORDER } from "@/lib/progressHelpers";
import type { MonthlyProgressAnalytics, WaqtProgressStat } from "@/types/amal";
import { MonthNav, type MonthNavProps } from "./MonthNav";

export interface WaqtBreakdownProps {
  monthNav: MonthNavProps;
  loggedDays: number;
  waqtStats: WaqtProgressStat[];
  dayDetails: Record<string, AnalyticsDayDetail>;
}

export function WaqtBreakdown({
  monthNav,
  loggedDays,
  waqtStats,
  dayDetails,
}: WaqtBreakdownProps) {
  const rows = useMemo(() => {
    const qazaByWaqt: Record<string, number> = {};
    const excusedByWaqt: Record<string, number> = {};
    for (const d of Object.values(dayDetails)) {
      for (const p of PRAYER_ORDER) {
        const st = d.statuses?.[p];
        if (st === "qaza") qazaByWaqt[p] = (qazaByWaqt[p] ?? 0) + 1;
        if (st === "excused") excusedByWaqt[p] = (excusedByWaqt[p] ?? 0) + 1;
      }
    }

    return waqtStats.map((w) => {
      const excusedCount = excusedByWaqt[w.key] ?? 0;
      const nonExcusedDenom = loggedDays - excusedCount;
      const denom = Math.max(1, nonExcusedDenom);
      const nonExcusedCompleted = Math.max(0, w.completedDays - excusedCount);
      const pct =
        loggedDays > 0 && nonExcusedDenom > 0
          ? Math.min(100, Math.round((nonExcusedCompleted / denom) * 100))
          : 0;
      const jamatPct =
        loggedDays > 0 && nonExcusedDenom > 0
          ? Math.min(100, Math.round((w.jamatDays / denom) * 100))
          : 0;
      return {
        ...w,
        pct,
        jamatPct,
        qazaCount: qazaByWaqt[w.key] ?? 0,
      };
    });
  }, [waqtStats, dayDetails, loggedDays]);

  const weakestKey = useMemo(() => {
    if (loggedDays < 7 || rows.length === 0) return null;
    const minPct = Math.min(...rows.map((r) => r.pct));
    const lowest = rows.filter((r) => r.pct === minPct);
    return lowest.length === 1 ? lowest[0].key : null;
  }, [rows, loggedDays]);

  return (
    <section aria-label={bn.heatmap.waqtTitle} className="pg-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="rf-display m-0 text-[20px] leading-7 font-semibold text-[var(--ink)]">
          {bn.heatmap.waqtTitle}
        </h2>
        <MonthNav {...monthNav} />
      </div>

      <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
        {rows.map((row) => (
          <li key={row.key} className="min-h-14">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-semibold text-[var(--ink)]">
                  {row.labelBn}
                </span>
                {weakestKey === row.key ? (
                  <span className="rounded-full border border-[var(--kaza)]/40 bg-[color-mix(in_srgb,var(--kaza)_12%,transparent)] px-2.5 py-0.5 text-[12px] font-semibold text-[var(--kaza)]">
                    {bn.heatmap.weakestChip}
                  </span>
                ) : null}
              </div>

              <div className="text-right">
                <span className="rf-display text-[20px] font-bold text-[var(--ink)] pg-num">
                  {fmt.num(row.pct)}%
                </span>
              </div>
            </div>

            <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-quiet)] ring-1 ring-[var(--line)]">
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-[var(--cat-four)] opacity-75 transition-all"
                style={{ width: `${row.pct}%` }}
              />
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-[var(--cat-fajr)] transition-all"
                style={{ width: `${row.jamatPct}%` }}
              />
            </div>

            <p className="mt-1 text-[13px] text-[var(--ink-muted)]">
              {bn.heatmap.waqtRow(row.pct, row.jamatPct, row.qazaCount)}
            </p>
          </li>
        ))}
      </ul>

      {loggedDays === 0 ? (
        <p className="mt-3 text-[14px] text-[var(--ink-muted)]">
          {bn.heatmap.emptyMonth}
        </p>
      ) : null}
    </section>
  );
}

export interface CategoryBreakdownProps {
  loggedDays: number;
  days: MonthlyProgressAnalytics["days"];
  dayDetails: Record<string, AnalyticsDayDetail>;
}

export function CategoryBreakdown({
  loggedDays,
  days,
  dayDetails,
}: CategoryBreakdownProps) {
  const totals = useMemo(() => {
    let fajrEarned = 0;
    let fourEarned = 0;
    let extraEarned = 0;

    for (const d of days) {
      if (d.points <= 0 && d.completedCount <= 0) continue;
      const detail = dayDetails[d.date];
      if (
        detail &&
        typeof detail.fajrPoints === "number" &&
        typeof detail.fourPoints === "number" &&
        typeof detail.extraPoints === "number"
      ) {
        fajrEarned += detail.fajrPoints;
        fourEarned += detail.fourPoints;
        extraEarned += detail.extraPoints;
      } else {
        const ex = detail
          ? (detail.extras.quran_recitation ? 2 : 0) +
            (detail.extras.hadith_reading ? 2 : 0) +
            (detail.extras.nafl_prayer ? 1 : 0)
          : 0;
        const salah = Math.max(0, d.points - ex);
        const f = d.fajrDone
          ? Math.max(0, salah - Math.max(0, d.completedCount - 1) * 4)
          : 0;
        fajrEarned += f;
        fourEarned += Math.max(0, salah - f);
        extraEarned += ex;
      }
    }

    const fajrPossible = Math.max(1, loggedDays * 20);
    const fourPossible = Math.max(1, loggedDays * 21);
    const extraPossible = Math.max(1, loggedDays * 5);
    const totalEarned = fajrEarned + fourEarned + extraEarned;
    const totalPossible = Math.max(1, loggedDays * 46);

    return {
      items: [
        {
          label: bn.heatmap.categoryLabels.fajr,
          earned: fajrEarned,
          possible: loggedDays * 20,
          pct: loggedDays > 0 ? Math.round((fajrEarned / fajrPossible) * 100) : 0,
          color: "var(--cat-fajr)",
        },
        {
          label: bn.heatmap.categoryLabels.four,
          earned: fourEarned,
          possible: loggedDays * 21,
          pct: loggedDays > 0 ? Math.round((fourEarned / fourPossible) * 100) : 0,
          color: "var(--cat-four)",
        },
        {
          label: bn.heatmap.categoryLabels.extra,
          earned: extraEarned,
          possible: loggedDays * 5,
          pct: loggedDays > 0 ? Math.round((extraEarned / extraPossible) * 100) : 0,
          color: "var(--cat-extra)",
        },
      ],
      totalEarned,
      totalPossible: loggedDays * 46,
      totalPct: loggedDays > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0,
    };
  }, [days, dayDetails, loggedDays]);

  return (
    <section aria-label={bn.heatmap.categoryTitle} className="pg-card p-5">
      <h2 className="rf-display m-0 mb-4 text-[20px] leading-7 font-semibold text-[var(--ink)]">
        {bn.heatmap.categoryTitle}
      </h2>

      <div className="space-y-4">
        {totals.items.map((item) => (
          <div key={item.label}>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-[14px]">
              <span className="font-semibold text-[var(--ink)]">{item.label}</span>
              <span className="text-[var(--ink-muted)] pg-num">
                {fmt.num(item.earned)}/{fmt.num(item.possible)} ({fmt.num(item.pct)}%)
              </span>
            </div>
            <div className="h-3 w-full overflow-hidden rounded-full bg-[var(--surface-quiet)] ring-1 ring-[var(--line)]">
              <span
                className="block h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, item.pct)}%`,
                  backgroundColor: item.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <p className="mt-4 border-t border-[var(--line)] pt-3 text-[14px] font-semibold text-[var(--ink)] pg-num">
        {bn.heatmap.categoryTotal(
          totals.totalEarned,
          totals.totalPossible,
          totals.totalPct
        )}
      </p>
    </section>
  );
}
