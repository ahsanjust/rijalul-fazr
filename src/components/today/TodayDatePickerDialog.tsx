"use client";

import { Calendar, RotateCcw } from "lucide-react";
import { DialogShell } from "@/components/ui";

export interface TodayDatePickerDialogProps {
  open: boolean;
  todayStr: string;
  selectedDate: string;
  onSelectDate: (date: string) => void;
  onClose: () => void;
}

export function TodayDatePickerDialog({
  open,
  todayStr,
  selectedDate,
  onSelectDate,
  onClose,
}: TodayDatePickerDialogProps) {
  if (!open) return null;

  return (
    <DialogShell title="তারিখ নির্বাচন করুন" onClose={onClose}>
      <div className="space-y-4">
        <p className="text-[14px] leading-[22px] text-[var(--ink-muted)]">
          আগের কোনো দিনের আমল দেখতে তারিখ বেছে নিন। পরবর্তী ফজর শুরু হয়ে যাওয়ায় আগের দিনের খাতা সীলকৃত (শুধুমাত্র দেখার জন্য) থাকবে।
        </p>

        <label className="block space-y-1.5">
          <span className="flex items-center gap-2 text-[14px] font-semibold text-[var(--ink)]">
            <Calendar className="size-4 text-[var(--brand)]" aria-hidden="true" />
            তারিখ
          </span>
          <input
            type="date"
            min="2020-01-01"
            max={todayStr}
            value={selectedDate}
            onChange={(e) => {
              const nextDate = e.target.value;
              if (
                /^\d{4}-\d{2}-\d{2}$/.test(nextDate) &&
                nextDate >= "2020-01-01" &&
                nextDate <= todayStr
              ) {
                onSelectDate(nextDate);
                onClose();
              }
            }}
            className="rf-input w-full"
          />
        </label>

        {selectedDate !== todayStr ? (
          <button
            type="button"
            onClick={() => {
              onSelectDate(todayStr);
              onClose();
            }}
            className="rf-btn rf-btn-tonal w-full"
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            আজকের আমলে ফিরে যান
          </button>
        ) : null}
      </div>
    </DialogShell>
  );
}
