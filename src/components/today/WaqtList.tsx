"use client";

import { useCallback, useImperativeHandle, useRef, type Ref } from "react";
import type { PhaseKey } from "@/lib/prayerPhase";
import { bn } from "@/lib/i18n/todayBn";
import { getStatusField } from "@/lib/scoring";
import { getWaqtLogState } from "@/lib/todayPoints";
import type { DailyPrayerLog, Gender, PrayerName } from "@/types/amal";
import { TodayChip } from "./TodayChip";
import { WaqtRow, type WaqtTiming } from "./WaqtRow";

export interface WaqtListItem {
  prayer: PrayerName;
  timing: WaqtTiming;
  log: Partial<DailyPrayerLog>;
  points: number;
  rangeBn: string;
  startBn: string;
}

export interface WaqtListHandle {
  /**
   * Expands the row, scrolls it to the centre of the screen and moves focus to
   * its first chip. Used by DayArc nodes and the NowCard secondary button
   * (spec section 8). Never logs anything.
   */
  focusRow: (prayer: PrayerName) => void;
}

export interface WaqtListProps {
  /** Always the five waqts in order: fajr, dhuhr, asr, maghrib, isha. */
  items: WaqtListItem[];
  gender: Gender;
  sealed?: boolean;
  qazaEnabled?: boolean;
  /** Only one row is open at a time; null = all collapsed. */
  expanded: PrayerName | null;
  onExpandedChange: (prayer: PrayerName | null) => void;
  onPatch: (prayer: PrayerName, patch: Partial<DailyPrayerLog>) => void;
  onQuickLog: (prayer: PrayerName) => void;
  onToggleFullDayExcused?: () => void;
  ref?: Ref<WaqtListHandle>;
}

/**
 * Spec section 3: the expanded row is the current waqt's row. In `duha` there is
 * no current waqt, so Fajr is expanded only while it is not fully logged. A row
 * that is already fully logged stays collapsed (spec 5.4 `done-full`).
 *
 * Use as the initial value of the parent's `expanded` state and re-apply on
 * phase change.
 */
export function getDefaultExpandedWaqt(
  phase: PhaseKey,
  items: ReadonlyArray<Pick<WaqtListItem, "prayer" | "log">>,
  gender: Gender
): PrayerName | null {
  const target: PrayerName = phase === "duha" ? "fajr" : phase;
  const item = items.find((i) => i.prayer === target);
  if (!item) return null;
  return getWaqtLogState(item.log, target, gender) === "full" ? null : target;
}

export function WaqtList({
  items,
  gender,
  sealed = false,
  qazaEnabled = true,
  expanded,
  onExpandedChange,
  onPatch,
  onQuickLog,
  onToggleFullDayExcused,
  ref,
}: WaqtListProps) {
  const listRef = useRef<HTMLUListElement>(null);

  const handleExpandedChange = useCallback(
    (prayer: PrayerName, next: boolean) => onExpandedChange(next ? prayer : null),
    [onExpandedChange]
  );

  useImperativeHandle(
    ref,
    () => ({
      focusRow(prayer) {
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        if (!sealed) onExpandedChange(prayer);

        // Wait for the commit that opens the row (and un-inerts its chips).
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            const row = listRef.current?.querySelector<HTMLElement>(`[data-prayer="${prayer}"]`);
            if (!row) return;

            const target =
              row.querySelector<HTMLElement>("[data-first-chip]") ??
              row.querySelector<HTMLElement>("button");
            target?.focus({ preventScroll: true });

            // If the row is still growing, centre it once the 220ms collapse transition ends.
            const wasOpen = row.dataset.open === "true";
            const center = () =>
              row.scrollIntoView({
                behavior: reduceMotion ? "auto" : "smooth",
                block: "center",
              });
            if (wasOpen || reduceMotion) center();
            else window.setTimeout(center, 230);
          })
        );
      },
    }),
    [onExpandedChange, sealed]
  );

  const allExcused =
    gender === "female" &&
    items.every((item) => item.log[getStatusField(item.prayer)] === "excused");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <ul
        ref={listRef}
        style={{ display: "flex", flexDirection: "column", gap: 8, margin: 0, padding: 0, listStyle: "none" }}
      >
        {items.map((item) => (
          <WaqtRow
            key={item.prayer}
            prayer={item.prayer}
            gender={gender}
            timing={item.timing}
            log={item.log}
            points={item.points}
            rangeBn={item.rangeBn}
            startBn={item.startBn}
            expanded={expanded === item.prayer}
            sealed={sealed}
            qazaEnabled={qazaEnabled}
            onExpandedChange={handleExpandedChange}
            onPatch={onPatch}
            onQuickLog={onQuickLog}
          />
        ))}
      </ul>

      {gender === "female" && !sealed && onToggleFullDayExcused ? (
        <TodayChip
          variant="quiet"
          label={allExcused ? bn.row.excusedDayActive : bn.row.excusedDayAction}
          shortLabel={allExcused ? bn.row.excusedDayUndo : bn.chip.excusedShort}
          ariaLabel={allExcused ? bn.row.excusedDayUndo : bn.row.excusedDayAction}
          pressed={allExcused}
          onToggle={onToggleFullDayExcused}
        />
      ) : null}
    </div>
  );
}
