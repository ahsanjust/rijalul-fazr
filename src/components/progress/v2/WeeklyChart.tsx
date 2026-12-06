"use client";

import { useMemo, useRef, useState } from "react";
import type { AnalyticsDayDetail } from "@/app/api/analytics/route";
import { bn, fmt } from "@/lib/i18n/progressBn";
import type { MonthlyProgressAnalytics } from "@/types/amal";
import { tapHaptic } from "./useProgressMotion";

export interface ChartDayPoint {
  date: string;
  total: number;
  fajr: number;
  four: number;
  extra: number;
  fajrDone: boolean;
  fullFive: boolean;
  hasLog: boolean;
  isToday: boolean;
}

export interface WeeklyChartProps {
  todayStr: string;
  month: string;
  monthDays: MonthlyProgressAnalytics["days"];
  recentSevenDays: NonNullable<MonthlyProgressAnalytics["recentSevenDays"]>;
  dayDetails: Record<string, AnalyticsDayDetail>;
}

function splitPoints(
  day: { date: string; points: number; completedCount: number; fajrDone: boolean },
  detail?: AnalyticsDayDetail
): { fajr: number; four: number; extra: number } {
  if (
    detail &&
    typeof detail.fajrPoints === "number" &&
    typeof detail.fourPoints === "number" &&
    typeof detail.extraPoints === "number"
  ) {
    return {
      fajr: detail.fajrPoints,
      four: detail.fourPoints,
      extra: detail.extraPoints,
    };
  }
  const extra = detail
    ? (detail.extras.quran_recitation ? 2 : 0) +
      (detail.extras.hadith_reading ? 2 : 0) +
      (detail.extras.nafl_prayer ? 1 : 0)
    : 0;
  const salah = Math.max(0, day.points - extra);
  if (!day.fajrDone) return { fajr: 0, four: salah, extra };
  const otherDone = Math.max(0, day.completedCount - 1);
  const approxFour = Math.min(salah, otherDone * 4);
  return { fajr: Math.max(0, salah - approxFour), four: approxFour, extra };
}

export function WeeklyChart({
  todayStr,
  month,
  monthDays,
  recentSevenDays,
  dayDetails,
}: WeeklyChartProps) {
  const [mode, setMode] = useState<"week" | "month">("week");
  const plotRef = useRef<HTMLDivElement>(null);

  const series: ChartDayPoint[] = useMemo(() => {
    const raw = mode === "week" ? recentSevenDays : monthDays;
    return raw.map((d) => {
      const detail = dayDetails[d.date];
      const parts = splitPoints(d, detail);
      return {
        date: d.date,
        total: d.points,
        fajr: parts.fajr,
        four: parts.four,
        extra: parts.extra,
        fajrDone: d.fajrDone,
        fullFive: d.completedCount === 5,
        hasLog: d.points > 0 || d.completedCount > 0 || Boolean(detail),
        isToday: d.date === todayStr,
      };
    });
  }, [mode, recentSevenDays, monthDays, dayDetails, todayStr]);

  const defaultSelectedDate = useMemo(() => {
    const todayMatch = series.find((s) => s.isToday && s.hasLog);
    if (todayMatch) return todayMatch.date;
    for (let i = series.length - 1; i >= 0; i -= 1) {
      if (series[i].hasLog) return series[i].date;
    }
    return series[series.length - 1]?.date ?? "";
  }, [series]);

  const [pickedDate, setPickedDate] = useState<string>("");
  const selectedIdx = useMemo(() => {
    const target = pickedDate && series.some((s) => s.date === pickedDate)
      ? pickedDate
      : defaultSelectedDate;
    const idx = series.findIndex((s) => s.date === target);
    return idx >= 0 ? idx : Math.max(0, series.length - 1);
  }, [pickedDate, series, defaultSelectedDate]);

  const selected = series[selectedIdx];
  const anyLog = series.some((s) => s.hasLog);

  // Summary sentence
  const summaryStats = useMemo(() => {
    const logged = series.filter((s) => s.hasLog);
    const fajrCount = series.filter((s) => s.fajrDone).length;
    const fullCount = series.filter((s) => s.fullFive).length;
    const avg =
      logged.length > 0
        ? (
            logged.reduce((acc, s) => acc + s.total, 0) / logged.length
          ).toFixed(1)
        : "0";
    return {
      fajrCount,
      fullCount,
      avgText: fmt.num(avg.endsWith(".0") ? avg.slice(0, -2) : avg),
    };
  }, [series]);

  // Unique best day when 2+ logged days exist
  const bestDate = useMemo(() => {
    const logged = series.filter((s) => s.hasLog && s.total > 0);
    if (logged.length < 2) return null;
    const maxPts = Math.max(...logged.map((s) => s.total));
    const winners = logged.filter((s) => s.total === maxPts);
    return winners.length === 1 ? winners[0].date : null;
  }, [series]);

  const selectByPointer = (clientX: number) => {
    const el = plotRef.current;
    if (!el || series.length === 0) return;
    const rect = el.getBoundingClientRect();
    const rel = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    const idx = Math.min(series.length - 1, Math.floor(rel * series.length));
    const next = series[idx];
    if (next && next.date !== selected?.date) {
      tapHaptic();
      setPickedDate(next.date);
    }
  };

  const monthEmpty = mode === "month" && !anyLog;

  return (
    <section aria-label={bn.chart.title} className="pg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="rf-display m-0 text-[20px] leading-7 font-semibold text-[var(--ink)]">
          {bn.chart.title}
        </h2>

        <div
          role="group"
          aria-label={bn.chart.title}
          className="inline-flex rounded-full border border-[var(--line)] bg-[var(--surface-quiet)] p-0.5"
        >
          {(["week", "month"] as const).map((t) => {
            const active = mode === t;
            return (
              <button
                key={t}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setMode(t);
                  setPickedDate("");
                }}
                className={`min-h-10 rounded-full px-3.5 text-[14px] font-semibold transition-colors ${
                  active
                    ? "bg-[var(--brand)] text-[var(--on-brand)]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {bn.chart.toggle[t]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Summary sentence */}
      <p className="mt-2 text-[14px] leading-[22px] text-[var(--ink-muted)]">
        {mode === "week"
          ? bn.chart.sentenceWeek(
              summaryStats.fajrCount,
              summaryStats.fullCount,
              summaryStats.avgText
            )
          : bn.chart.sentenceMonth(
              summaryStats.fajrCount,
              summaryStats.fullCount,
              summaryStats.avgText
            )}
      </p>

      {/* Fixed 48px detail strip */}
      <div
        aria-live="polite"
        className="mt-3 flex min-h-12 items-center rounded-2xl border border-[var(--line)] bg-[var(--surface-quiet)] px-3.5 py-2 text-[14px] leading-[22px] text-[var(--ink)]"
      >
        {selected && anyLog ? (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <span className="font-semibold">
              {bn.chart.detail(
                selected.date,
                selected.total,
                selected.fajr,
                selected.four,
                selected.extra
              )}
            </span>
          </div>
        ) : (
          <span className="text-[var(--ink-muted)]">{bn.chart.empty}</span>
        )}
      </div>

      {/* Plot */}
      <div className="mt-4 flex gap-2.5">
        {/* Y-axis */}
        <div
          aria-hidden="true"
          className="flex h-[200px] shrink-0 flex-col justify-between py-0.5 text-right text-[14px] text-[var(--ink-muted)] pg-num"
        >
          <span>{fmt.num(46)}</span>
          <span>{fmt.num(30)}</span>
          <span>{fmt.num(15)}</span>
          <span>{fmt.num(0)}</span>
        </div>

        {/* Bars / Scrubbing plot */}
        <div className="relative min-w-0 flex-1">
          {/* Dashed guide lines at 15, 30, 46 */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[200px]"
          >
            {[0, 33.33, 66.67, 100].map((topPct) => (
              <div
                key={topPct}
                className="absolute inset-x-0 border-t border-dashed border-[var(--line)]"
                style={{ top: `${topPct}%` }}
              />
            ))}
          </div>

          <div
            ref={plotRef}
            tabIndex={0}
            role="img"
            aria-label={`${bn.chart.title} · ${fmt.monthYear(month)}`}
            onPointerDown={(e) => {
              if (mode === "month") {
                e.currentTarget.setPointerCapture(e.pointerId);
                selectByPointer(e.clientX);
              }
            }}
            onPointerMove={(e) => {
              if (mode === "month" && e.buttons > 0) {
                selectByPointer(e.clientX);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") {
                e.preventDefault();
                const next = Math.max(0, selectedIdx - 1);
                if (series[next]) setPickedDate(series[next].date);
              } else if (e.key === "ArrowRight") {
                e.preventDefault();
                const next = Math.min(series.length - 1, selectedIdx + 1);
                if (series[next]) setPickedDate(series[next].date);
              }
            }}
            className="relative flex h-[200px] items-end justify-between gap-[2px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]"
          >
            {series.map((d, idx) => {
              const isSel = selected?.date === d.date;
              const hTotal = Math.min(100, (d.total / 46) * 100);
              const fajrPct = d.total > 0 ? (d.fajr / d.total) * 100 : 0;
              const fourPct = d.total > 0 ? (d.four / d.total) * 100 : 0;
              const extraPct = d.total > 0 ? (d.extra / d.total) * 100 : 0;

              return (
                <button
                  key={d.date}
                  type="button"
                  tabIndex={-1}
                  aria-label={`${fmt.dayMonth(d.date)} · ${fmt.num(d.total)}`}
                  onClick={() => {
                    tapHaptic();
                    setPickedDate(d.date);
                  }}
                  className={`relative flex h-full min-w-0 flex-1 flex-col items-center justify-end p-0 transition-opacity ${
                    mode === "week" ? "max-w-[36px]" : ""
                  } ${isSel ? "opacity-100" : "opacity-85 hover:opacity-100"}`}
                >
                  {bestDate === d.date ? (
                    <span
                      aria-hidden="true"
                      className="mb-1 size-1.5 rounded-full bg-[var(--gold-500)]"
                    />
                  ) : null}

                  {d.hasLog && d.total > 0 ? (
                    <div
                      className={`flex w-full flex-col-reverse overflow-hidden rounded-t-[6px] ${
                        mode === "week" ? "max-w-[28px]" : "max-w-[10px]"
                      } ${
                        d.isToday
                          ? "ring-1.5 ring-dashed ring-[var(--brand)]"
                          : isSel
                            ? "ring-2 ring-[var(--ink)] ring-offset-1 ring-offset-[var(--surface)]"
                            : ""
                      }`}
                      style={{ height: `${Math.max(4, hTotal)}%`, gap: "1px" }}
                    >
                      {d.fajr > 0 ? (
                        <span
                          className="block w-full bg-[var(--cat-fajr)]"
                          style={{ height: `${fajrPct}%` }}
                        />
                      ) : null}
                      {d.four > 0 ? (
                        <span
                          className="block w-full bg-[var(--cat-four)]"
                          style={{ height: `${fourPct}%` }}
                        />
                      ) : null}
                      {d.extra > 0 ? (
                        <span
                          className="block w-full bg-[var(--cat-extra)]"
                          style={{ height: `${extraPct}%` }}
                        />
                      ) : null}
                    </div>
                  ) : (
                    <span
                      aria-hidden="true"
                      className={`block h-1 rounded-full bg-[var(--line-strong)] ${
                        mode === "week" ? "w-6" : "w-full max-w-[7px]"
                      } ${isSel ? "bg-[var(--brand)]" : ""}`}
                    />
                  )}

                  {/* Vertical cursor line on selected bar in month view */}
                  {mode === "month" && isSel ? (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--ink)]/25"
                    />
                  ) : null}

                  <span className="sr-only">
                    {idx + 1}: {d.total}
                  </span>
                </button>
              );
            })}
          </div>

          {/* X-axis labels */}
          <div
            aria-hidden="true"
            className="mt-1.5 flex items-center justify-between gap-[2px] text-[13px] text-[var(--ink-muted)] pg-num"
          >
            {series.map((d, idx) => {
              const dayNum = Number(d.date.slice(8, 10));
              if (mode === "week") {
                const wd = bn.weekdaysShortMon[
                  (new Date(`${d.date}T12:00:00Z`).getUTCDay() + 6) % 7
                ];
                return (
                  <div
                    key={d.date}
                    className={`min-w-0 flex-1 text-center leading-tight ${
                      selected?.date === d.date
                        ? "font-semibold text-[var(--ink)]"
                        : ""
                    }`}
                  >
                    <span className="block">{wd}</span>
                    <span className="block">{fmt.num(dayNum)}</span>
                  </div>
                );
              }
              const show = dayNum === 1 || dayNum % 5 === 0 || idx === series.length - 1;
              return (
                <div key={d.date} className="min-w-0 flex-1 text-center text-[11px]">
                  {show ? fmt.num(dayNum) : ""}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 border-t border-[var(--line)] pt-3 text-[14px] text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[var(--cat-fajr)]" aria-hidden="true" />
          {bn.chart.legend.fajr}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[var(--cat-four)]" aria-hidden="true" />
          {bn.chart.legend.four}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[var(--cat-extra)]" aria-hidden="true" />
          {bn.chart.legend.extra}
        </span>
      </div>

      {monthEmpty ? (
        <p className="mt-2 text-[14px] text-[var(--ink-muted)]">
          {bn.heatmap.emptyMonth}
        </p>
      ) : null}

      {/* Accessible screen-reader data table */}
      <table className="sr-only">
        <caption>{bn.chart.title}</caption>
        <thead>
          <tr>
            <th>তারিখ</th>
            <th>মোট</th>
            <th>{bn.chart.legend.fajr}</th>
            <th>{bn.chart.legend.four}</th>
            <th>{bn.chart.legend.extra}</th>
          </tr>
        </thead>
        <tbody>
          {series.map((d) => (
            <tr key={d.date}>
              <td>{fmt.dayMonth(d.date)}</td>
              <td>{d.total}</td>
              <td>{d.fajr}</td>
              <td>{d.four}</td>
              <td>{d.extra}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
