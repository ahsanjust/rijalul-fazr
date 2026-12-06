"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check, Lock, StickyNote } from "lucide-react";
import type { AnalyticsDayDetail } from "@/app/api/analytics/route";
import { bn, fmt, prayerBn, prayerStatusWord } from "@/lib/i18n/progressBn";
import {
  getHeatmapLevel,
  PRAYER_ORDER,
  type HeatmapLevel,
} from "@/lib/progressHelpers";
import { MAX_DAILY_POINTS, type MonthlyProgressAnalytics } from "@/types/amal";
import { MonthNav, type MonthNavProps } from "./MonthNav";
import { Sheet } from "./Sheet";
import { tapHaptic } from "./useProgressMotion";

export interface HeatmapCardProps {
  month: string;
  todayStr: string;
  joinDate?: string | null;
  monthNav: MonthNavProps;
  days: MonthlyProgressAnalytics["days"];
  dayDetails: Record<string, AnalyticsDayDetail>;
  cachedMonths?: Record<string, MonthlyProgressAnalytics["days"]>;
  onJumpToMonth?: (monthStr: string) => void;
}

const LEVEL_BG: Record<HeatmapLevel, string> = {
  0: "var(--hm-0)",
  1: "var(--hm-1)",
  2: "var(--hm-2)",
  3: "var(--hm-3)",
  4: "var(--hm-4)",
};

const LEVEL_FG: Record<HeatmapLevel, string> = {
  0: "var(--hm-fg-0)",
  1: "var(--hm-fg-1)",
  2: "var(--hm-fg-2)",
  3: "var(--hm-fg-3)",
  4: "var(--hm-fg-4)",
};

export function HeatmapCard({
  month,
  todayStr,
  joinDate,
  monthNav,
  days,
  dayDetails,
  cachedMonths,
  onJumpToMonth,
}: HeatmapCardProps) {
  const [view, setView] = useState<"month" | "year">("month");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const yearNum = Number(month.slice(0, 4)) || 2026;
  const [selectedYear, setSelectedYear] = useState(yearNum);

  const monthCells = useMemo(() => {
    const first = days[0]?.date ?? `${month}-01`;
    const [y, m] = first.split("-").map(Number);
    const firstDt = new Date(Date.UTC(y, m - 1, 1, 12));
    // Monday first: Sun(0) -> 6, Mon(1) -> 0
    const leadBlanks = (firstDt.getUTCDay() + 6) % 7;
    const totalCells = 42; // 6 rows fixed height
    const byDate = new Map(days.map((d) => [d.date, d]));
    const items: Array<{
      key: string;
      date: string | null;
      dayNum: number | null;
      points: number;
      fullFive: boolean;
      level: HeatmapLevel;
      isToday: boolean;
      isFuture: boolean;
      isBeforeJoin: boolean;
    }> = [];

    for (let i = 0; i < totalCells; i += 1) {
      const dayIdx = i - leadBlanks;
      const dStr =
        dayIdx >= 0 && dayIdx < days.length
          ? days[dayIdx].date
          : null;
      if (!dStr) {
        items.push({
          key: `blank-${i}`,
          date: null,
          dayNum: null,
          points: 0,
          fullFive: false,
          level: 0,
          isToday: false,
          isFuture: false,
          isBeforeJoin: false,
        });
        continue;
      }
      const entry = byDate.get(dStr);
      const pts = entry?.points ?? 0;
      items.push({
        key: dStr,
        date: dStr,
        dayNum: Number(dStr.slice(8, 10)),
        points: pts,
        fullFive: (entry?.completedCount ?? 0) === 5,
        level: getHeatmapLevel(pts),
        isToday: dStr === todayStr,
        isFuture: Boolean(todayStr) && dStr > todayStr,
        isBeforeJoin: Boolean(joinDate) && dStr < (joinDate as string),
      });
    }
    return items;
  }, [days, month, todayStr, joinDate]);

  const bestDay = useMemo(() => {
    let best: { date: string; points: number } | null = null;
    for (const d of days) {
      if (d.points > 0 && (!best || d.points > best.points)) {
        best = { date: d.date, points: d.points };
      }
    }
    return best;
  }, [days]);

  // Year mini-months built from current + cached months
  const yearSummary = useMemo(() => {
    const allDaysMap = new Map<string, MonthlyProgressAnalytics["days"]>();
    if (cachedMonths) {
      for (const [mKey, mDays] of Object.entries(cachedMonths)) {
        allDaysMap.set(mKey, mDays);
      }
    }
    allDaysMap.set(month, days);

    const months = Array.from({ length: 12 }, (_, mIdx) => {
      const mStr = `${selectedYear}-${String(mIdx + 1).padStart(2, "0")}`;
      const mDays = allDaysMap.get(mStr) ?? [];
      const firstDt = new Date(Date.UTC(selectedYear, mIdx, 1, 12));
      const daysInMonth = new Date(
        Date.UTC(selectedYear, mIdx + 1, 0, 12)
      ).getUTCDate();
      const leadBlanks = (firstDt.getUTCDay() + 6) % 7;
      const byDate = new Map(mDays.map((d) => [d.date, d]));

      let logged = 0;
      let fajr = 0;
      const cells: Array<{
        key: string;
        level: HeatmapLevel;
        isToday: boolean;
        blank: boolean;
      }> = [];

      for (let i = 0; i < leadBlanks; i += 1) {
        cells.push({ key: `b-${i}`, level: 0, isToday: false, blank: true });
      }
      for (let d = 1; d <= daysInMonth; d += 1) {
        const dStr = `${mStr}-${String(d).padStart(2, "0")}`;
        const row = byDate.get(dStr);
        if (row && (row.points > 0 || row.completedCount > 0)) logged += 1;
        if (row?.fajrDone) fajr += 1;
        cells.push({
          key: dStr,
          level: getHeatmapLevel(row?.points ?? 0),
          isToday: dStr === todayStr,
          blank: false,
        });
      }
      return { mStr, mIdx, logged, fajr, cells };
    });

    const loggedTotal = months.reduce((sum, m) => sum + m.logged, 0);
    const fajrTotal = months.reduce((sum, m) => sum + m.fajr, 0);

    return { months, loggedTotal, fajrTotal };
  }, [cachedMonths, days, month, selectedYear, todayStr]);

  const activeDaySummary = selectedDay
    ? days.find((d) => d.date === selectedDay)
    : null;
  const activeDayDetail = selectedDay ? dayDetails[selectedDay] : null;
  const activePoints = activeDayDetail?.points ?? activeDaySummary?.points ?? 0;
  const isTodaySelected = selectedDay === todayStr;

  return (
    <section aria-label={bn.heatmap.title} className="pg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="rf-display m-0 text-[20px] leading-7 font-semibold text-[var(--ink)]">
          {bn.heatmap.title}
        </h2>

        <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--surface-quiet)] p-0.5">
          {(["month", "year"] as const).map((t) => {
            const active = view === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => setView(t)}
                className={`min-h-10 rounded-full px-3.5 text-[14px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--brand)] text-[var(--on-brand)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {bn.heatmap.toggle[t]}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between">
        {view === "month" ? (
          <MonthNav {...monthNav} />
        ) : (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedYear((y) => y - 1)}
              className="min-h-10 rounded-full border border-[var(--line)] bg-[var(--surface-quiet)] px-3 text-[14px] font-semibold text-[var(--ink)]"
            >
              ←
            </button>
            <span className="text-[15px] font-semibold text-[var(--ink)]">
              {fmt.num(selectedYear)}
            </span>
            <button
              type="button"
              disabled={selectedYear >= (Number(todayStr.slice(0, 4)) || yearNum)}
              onClick={() => setSelectedYear((y) => y + 1)}
              className="min-h-10 rounded-full border border-[var(--line)] bg-[var(--surface-quiet)] px-3 text-[14px] font-semibold text-[var(--ink)] disabled:opacity-40"
            >
              →
            </button>
          </div>
        )}
      </div>

      {view === "month" ? (
        <div className="mt-4">
          {/* Weekday header */}
          <div className="mb-2 grid grid-cols-7 gap-1.5 text-center text-[13px] font-semibold text-[var(--ink-muted)]">
            {bn.weekdaysShortMon.map((w) => (
              <span key={w}>{w}</span>
            ))}
          </div>

          {/* 6-row fixed grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {monthCells.map((cell) => {
              if (!cell.date || !cell.dayNum) {
                return <div key={cell.key} className="aspect-square" />;
              }

              const disabled = cell.isFuture || cell.isBeforeJoin;

              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={disabled}
                  aria-label={fmt.cellLabel(cell.date, cell.points)}
                  onClick={() => {
                    tapHaptic();
                    setSelectedDay(cell.date);
                  }}
                  className={`rf-display relative flex aspect-square min-h-0 min-w-0 items-center justify-center rounded-xl text-[16px] leading-none font-semibold transition-transform active:scale-95 sm:text-[17px] ${
                    cell.isFuture
                      ? "border border-dashed border-[var(--line-strong)] bg-[var(--surface-quiet)]/45 text-[var(--ink-muted)]"
                      : cell.isBeforeJoin
                        ? "bg-[var(--surface-quiet)]/30 text-[var(--ink-muted)]/75"
                        : ""
                  } ${cell.isToday ? "font-bold ring-2 ring-[var(--brand)] ring-offset-1 ring-offset-[var(--surface)]" : ""}`}
                  style={
                    disabled
                      ? undefined
                      : {
                          backgroundColor: LEVEL_BG[cell.level],
                          color: LEVEL_FG[cell.level],
                        }
                  }
                >
                  <span>{fmt.num(cell.dayNum)}</span>
                  {cell.fullFive && !disabled ? (
                    <span
                      aria-hidden="true"
                      className="absolute top-1 right-1 size-1.5 rounded-full bg-[var(--gold-500)]"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          {/* Legend + best day */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--ink-muted)]">
            <div className="flex items-center gap-1.5">
              <span>{bn.heatmap.legendLow}</span>
              {([0, 1, 2, 3, 4] as const).map((lvl) => (
                <span
                  key={lvl}
                  aria-hidden="true"
                  className="inline-block size-3.5 rounded-[4px]"
                  style={{ backgroundColor: LEVEL_BG[lvl] }}
                />
              ))}
              <span>{bn.heatmap.legendHigh}</span>
            </div>

            {bestDay ? (
              <span className="font-medium text-[var(--ink)]">
                {bn.heatmap.bestDay(bestDay.date, bestDay.points)}
              </span>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <div className="grid grid-cols-3 gap-3.5 sm:grid-cols-4 lg:grid-cols-6">
            {yearSummary.months.map((m) => (
              <button
                key={m.mStr}
                type="button"
                aria-label={bn.heatmap.monthButton(m.mIdx, m.logged)}
                onClick={() => {
                  onJumpToMonth?.(m.mStr);
                  setView("month");
                }}
                className="rounded-xl border border-[var(--line)] bg-[var(--surface-quiet)] p-2 text-left transition-colors hover:border-[var(--brand)]"
              >
                <span className="mb-1.5 block text-[13px] font-semibold text-[var(--ink)]">
                  {fmt.monthShort(m.mIdx)}
                </span>
                <div className="grid grid-cols-7 gap-[2px]">
                  {m.cells.map((c) => (
                    <span
                      key={c.key}
                      className={`block aspect-square rounded-[2px] ${
                        c.isToday ? "ring-1 ring-[var(--brand)]" : ""
                      }`}
                      style={
                        c.blank
                          ? undefined
                          : { backgroundColor: LEVEL_BG[c.level] }
                      }
                    />
                  ))}
                </div>
              </button>
            ))}
          </div>
          <p className="mt-3 text-[14px] text-[var(--ink-muted)]">
            {bn.heatmap.yearLine(
              selectedYear,
              yearSummary.loggedTotal,
              yearSummary.fajrTotal
            )}
          </p>
        </div>
      )}

      {/* DaySheet */}
      <Sheet
        id="heatmap-day-sheet"
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={
          selectedDay
            ? `${fmt.dayMonth(selectedDay)} · ${fmt.weekday(selectedDay)}`
            : ""
        }
        closeLabel={bn.ledger.sheetClose}
      >
        {selectedDay ? (
          <div className="space-y-4 pt-2">
            {/* Score ring summary */}
            <div className="flex items-center justify-between rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] px-4 py-3">
              <div>
                <p className="m-0 text-[14px] text-[var(--ink-muted)]">
                  অর্জিত পয়েন্ট
                </p>
                <p className="rf-display m-0 text-[24px] font-bold text-[var(--ink)] pg-num">
                  {fmt.num(activePoints)}/{fmt.num(MAX_DAILY_POINTS)}
                </p>
              </div>
              <div className="grid size-14 place-items-center rounded-full border-4 border-[var(--brand)] bg-[var(--brand-tint)] text-[15px] font-bold text-[var(--ink)] pg-num">
                {fmt.num(Math.round((activePoints / MAX_DAILY_POINTS) * 100))}%
              </div>
            </div>

            {/* 5 waqt statuses */}
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {PRAYER_ORDER.map((prayer) => {
                const status =
                  activeDayDetail?.statuses?.[prayer] ?? "pending";
                const jamat = Boolean(activeDayDetail?.jamats?.[prayer]);
                const word = prayerStatusWord(status, jamat);
                const done = status !== "pending";
                return (
                  <li
                    key={prayer}
                    className="flex min-h-12 items-center justify-between rounded-xl border border-[var(--line)] px-3.5 py-2"
                  >
                    <span className="text-[16px] font-semibold text-[var(--ink)]">
                      {prayerBn[prayer]}
                    </span>
                    <span
                      className="pg-status-chip"
                      data-status={
                        status === "qaza"
                          ? "qaza"
                          : status === "excused"
                            ? "excused"
                            : undefined
                      }
                    >
                      {done ? <Check className="size-3.5" aria-hidden="true" /> : null}
                      {word}
                    </span>
                  </li>
                );
              })}
            </ul>

            {/* Extras */}
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["quran_recitation", bn.heatmap.dayExtras.quran],
                  ["hadith_reading", bn.heatmap.dayExtras.hadith],
                  ["nafl_prayer", bn.heatmap.dayExtras.nafl],
                ] as const
              ).map(([key, label]) => {
                const ok = Boolean(activeDayDetail?.extras?.[key]);
                return (
                  <span
                    key={key}
                    className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[14px] font-semibold ${
                      ok
                        ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--ink)]"
                        : "border-[var(--line)] bg-[var(--surface-quiet)] text-[var(--ink-muted)]"
                    }`}
                  >
                    {ok ? <Check className="size-3.5" aria-hidden="true" /> : null}
                    {label}
                  </span>
                );
              })}

              {activeDayDetail?.hasNote ? (
                <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--line-strong)] bg-[var(--surface-quiet)] px-3 text-[14px] font-medium text-[var(--ink)]">
                  <StickyNote className="size-3.5" aria-hidden="true" />
                  {bn.heatmap.noteChip}
                </span>
              ) : null}
            </div>

            {/* Footer */}
            {isTodaySelected ? (
              <Link
                href="/dashboard"
                className="rf-btn rf-btn-primary w-full"
              >
                {bn.heatmap.footerToday}
              </Link>
            ) : (
              <p className="flex items-center justify-center gap-2 rounded-2xl bg-[color-mix(in_srgb,var(--gold)_14%,transparent)] px-4 py-3 text-[14px] font-semibold text-[var(--gold)]">
                <Lock className="size-4" aria-hidden="true" />
                {bn.heatmap.footerSealed}
              </p>
            )}
          </div>
        ) : null}
      </Sheet>
    </section>
  );
}
