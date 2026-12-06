"use client";

import { useEffect, useRef } from "react";
import { toBanglaNumber as num } from "@/lib/scoring";
import { bnP2 } from "@/lib/i18n/todayBn.part2";

export interface DateStripDay {
  /** YYYY-MM-DD, the Amal-day date (never the calendar date between midnight and Fajr). */
  date: string;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  /** Day of month, rendered with the Bangla numeral formatter. */
  dayOfMonth: number;
  /** The day has any log: shows the small dot. */
  hasLog: boolean;
}

export interface DateStripProps {
  /** The seven days, oldest first, ending with today. */
  days: DateStripDay[];
  selectedDate: string;
  todayDate: string;
  onSelect: (date: string) => void;
}

/**
 * Seven chips, each at least 48 by 64px. Today has the brand fill; the selected
 * day has a ring. On 320px screens the strip scrolls and keeps the selected day
 * centred instead of shrinking the touch targets.
 */
export function DateStrip({ days, selectedDate, todayDate, onSelect }: DateStripProps) {
  const listRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const selected = list?.querySelector<HTMLElement>('[aria-current="date"]');
    if (!list || !selected || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = selected.offsetLeft - (list.clientWidth - selected.clientWidth) / 2;
  }, [selectedDate]);

  return (
    <ul ref={listRef} className="rf-datestrip" aria-label={bnP2.dateStrip.label}>
      {days.map((day) => {
        const isToday = day.date === todayDate;
        const isSelected = day.date === selectedDate;
        const weekdayFull = bnP2.dateStrip.weekdayFull[day.weekday] ?? "";
        const label = `${weekdayFull} ${num(day.dayOfMonth)}${isToday ? `, ${bnP2.dateStrip.today}` : ""}`;

        return (
          <li key={day.date} style={{ display: "flex" }}>
            <button
              type="button"
              className="rf-datechip"
              data-today={isToday}
              aria-current={isSelected ? "date" : undefined}
              aria-label={label}
              onClick={() => onSelect(day.date)}
            >
              <span className="rf-datechip-wd" aria-hidden="true">
                {bnP2.dateStrip.weekdayShort[day.weekday]}
              </span>
              <span className="rf-datechip-day" aria-hidden="true">
                {num(day.dayOfMonth)}
              </span>
              <span
                className="rf-datechip-dot"
                aria-hidden="true"
                style={{ visibility: day.hasLog ? "visible" : "hidden" }}
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
