"use client";

import { memo, useEffect, useState } from "react";
import {
  BookHeart,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CloudSun,
  Landmark,
  Moon,
  PencilLine,
  ScrollText,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  X,
} from "lucide-react";
import {
  calculateExtraAmalsPoints,
  calculateSalahPoints,
  calculateWaqtPoints,
  getJamatField,
  getStatusField,
  getSunnahField,
  getWaqtMaxPoints,
  isPrayerDone,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  DailyPrayerLog,
  EXTRA_AMAL_METADATA,
  EXTRA_AMALS_MAX_POINTS,
  ExtraAmalKey,
  Gender,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
  PrayerName,
  PrayerStatus,
} from "@/types/amal";
import { FAZR_AMAL } from "@/data/fazrAmal";

const EXTRA_AMAL_ICONS: Record<ExtraAmalKey, typeof BookOpen> = {
  quran_recitation: BookOpen,
  hadith_reading: ScrollText,
  nafl_prayer: Sparkles,
};

const PRAYER_ICONS: Record<PrayerName, typeof Sunrise> = {
  fajr: Sunrise,
  dhuhr: Sun,
  asr: CloudSun,
  maghrib: Sunset,
  isha: Moon,
};

interface PrayerCardListProps {
  log: DailyPrayerLog;
  gender: Gender;
  savingState: "idle" | "saving" | "saved" | "error";
  onChangeLog: (updated: DailyPrayerLog) => void;
}

export const PrayerCardList = memo(function PrayerCardList({
  log,
  gender,
  savingState,
  onChangeLog,
}: PrayerCardListProps) {
  const [expandedPrayer, setExpandedPrayer] = useState<PrayerName | null>(
    "fajr"
  );
  const [isNoteOpen, setIsNoteOpen] = useState(() => Boolean(log.note));
  const [readerOpen, setReaderOpen] = useState(false);
  const [activeAmal, setActiveAmal] = useState(0);
  const note = log.note ?? "";

  // Reader modal: Escape closes, arrows page between adhkar.
  useEffect(() => {
    if (!readerOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setReaderOpen(false);
      if (event.key === "ArrowRight") {
        setActiveAmal((index) => Math.min(FAZR_AMAL.length - 1, index + 1));
      }
      if (event.key === "ArrowLeft") {
        setActiveAmal((index) => Math.max(0, index - 1));
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [readerOpen]);

  const completedCount = PRAYER_METADATA.filter((meta) =>
    isPrayerDone(log[getStatusField(meta.key)])
  ).length;
  const salahPoints = calculateSalahPoints(log, gender);
  const extraPoints = calculateExtraAmalsPoints(log);

  function toggleExtraAmal(key: ExtraAmalKey) {
    onChangeLog({
      ...log,
      [key]: !log[key],
    });
  }

  const statusChoices: PrayerStatus[] =
    gender === "female"
      ? ["ontime", "late", "qaza", "excused", "pending"]
      : ["ontime", "late", "qaza", "pending"];

  function updatePrayerStatus(prayer: PrayerName, status: PrayerStatus) {
    const statusField = getStatusField(prayer);
    const sunnahField = getSunnahField(prayer);
    const jamatField = getJamatField(prayer);

    const next: DailyPrayerLog = {
      ...log,
      [statusField]: status,
      ...(status === "pending" || status === "excused"
        ? { [jamatField]: false }
        : {}),
      ...(status === "pending" ? { [sunnahField]: false } : {}),
    };
    onChangeLog(next);
  }

  function toggleQuickDone(prayer: PrayerName) {
    const statusField = getStatusField(prayer);
    const current = log[statusField];
    updatePrayerStatus(prayer, isPrayerDone(current) ? "pending" : "ontime");
  }

  function toggleBooleanField(
    field: ReturnType<typeof getSunnahField> | ReturnType<typeof getJamatField>
  ) {
    const prayer = field.split("_")[0] as PrayerName;
    const statusField = getStatusField(prayer);
    const currentStatus = log[statusField];
    const nextValue = !log[field];

    const next: DailyPrayerLog = {
      ...log,
      [field]: nextValue,
      // Auto-mark prayer ontime if user checks sunnah/jamat from pending
      ...(nextValue && currentStatus === "pending"
        ? { [statusField]: "ontime" as PrayerStatus }
        : {}),
    };
    onChangeLog(next);
  }

  return (
    <div className="space-y-3 px-3 pt-4 pb-8 sm:space-y-4 sm:px-4">
      {/* Main Section Header Card matching Muslim Bangla style */}
      <div className="mb-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
              <Landmark className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1a241d]">নামাজ</h2>
              <p className="text-xs text-[#667068]">পাঁচ ওয়াক্ত ফরজ নামাজ</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {savingState === "saving" && (
              <span className="text-[11px] font-medium text-[#667068]">
                সেভ হচ্ছে...
              </span>
            )}
            {savingState === "saved" && (
              <span className="text-[11px] font-semibold text-[#0e5b3a]">
                সংরক্ষিত ✓
              </span>
            )}
            {savingState === "error" && (
              <span className="text-[11px] font-semibold text-red-600">
                সেভ ব্যর্থ
              </span>
            )}
            <span className="rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
              {toBanglaNumber(salahPoints)}/৪০ পয়েন্ট
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#0e5b3a]/25 bg-[#faf8f3] text-xs font-bold text-[#0e5b3a] sm:h-10 sm:w-10">
              {toBanglaNumber(completedCount)}/৫
            </span>
          </div>
        </div>

        {/* 5 Waqt Cards Stack */}
        <div className="mt-4 space-y-3">
          {PRAYER_METADATA.map((meta) => {
            const Icon = PRAYER_ICONS[meta.key];
            const status = log[getStatusField(meta.key)];
            const sunnah = log[getSunnahField(meta.key)];
            const jamat = log[getJamatField(meta.key)];
            const done = isPrayerDone(status);
            const isExpanded = expandedPrayer === meta.key;
            const statusMeta = PRAYER_STATUS_LABELS[status];
            const subDoneCount = (sunnah ? 1 : 0) + (jamat ? 1 : 0);
            const waqtPoints = calculateWaqtPoints(meta.key, log, gender);
            const waqtMaxPoints = getWaqtMaxPoints(meta.key);

            return (
              <div
                key={meta.key}
                className={`rounded-2xl border transition-colors ${
                  done
                    ? "border-[#bfe0cc] bg-[#f4faf6]"
                    : "border-[#ebe6da] bg-white"
                }`}
              >
                {/* Top Prayer Row */}
                <div className="flex items-center justify-between gap-2 p-3 sm:gap-3 sm:p-3.5">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedPrayer(isExpanded ? null : meta.key)
                    }
                    className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2.5 text-left sm:gap-3"
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
                        done
                          ? "bg-[#0e5b3a] text-white"
                          : "bg-[#e7f3ec] text-[#0e5b3a]"
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-base font-bold text-[#1a241d]">
                          {meta.labelBn}
                        </span>
                        {meta.isCampaignFocus && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            <Sparkles className="h-2.5 w-2.5" />
                            ক্যাম্পেইন
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            waqtPoints > 0
                              ? "bg-[#e7f3ec] text-[#0e5b3a]"
                              : "bg-stone-100 text-[#667068]"
                          }`}
                        >
                          {toBanglaNumber(waqtPoints)}/
                          {toBanglaNumber(waqtMaxPoints)} পয়েন্ট
                        </span>
                        {done && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusMeta.pillClass}`}
                          >
                            {statusMeta.labelBn}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[#667068]">
                        {meta.fardRakatBn} · {meta.timeHintBn}
                        {subDoneCount > 0
                          ? ` · আমল ${toBanglaNumber(subDoneCount)}/২`
                          : ""}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`${meta.labelBn} চিহ্নিত করুন`}
                      onClick={() => toggleQuickDone(meta.key)}
                      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition-colors active:scale-95 ${
                        done
                          ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                          : "border-[#d8d2c5] bg-white text-transparent hover:border-[#0e5b3a]/50"
                      }`}
                    >
                      <Check className="h-4 w-4" strokeWidth={3} />
                    </button>

                    <button
                      type="button"
                      aria-label="বিস্তারিত দেখুন"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setExpandedPrayer(isExpanded ? null : meta.key)
                      }
                      className="flex h-10 w-10 items-center justify-center rounded-full text-[#667068] hover:bg-stone-100"
                    >
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Sub-tree matching reference 504.jpg / 513.jpg */}
                {isExpanded && (
                  <div className="border-t border-[#e8e3d7]/70 px-4 pt-3 pb-4">
                    {/* Status Chips */}
                    <div className="mb-3.5 flex flex-wrap gap-1.5">
                      {statusChoices.map((choice) => {
                        const info = PRAYER_STATUS_LABELS[choice];
                        const active = status === choice;
                        return (
                          <button
                            key={choice}
                            type="button"
                            onClick={() => updatePrayerStatus(meta.key, choice)}
                            className={`min-h-[36px] rounded-full border px-3 py-1 text-xs font-semibold transition-colors active:scale-95 ${
                              active
                                ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                                : "border-[#e8e3d7] bg-white text-[#667068] hover:border-[#0e5b3a]/40"
                            }`}
                          >
                            {info.labelBn}
                          </button>
                        );
                      })}
                    </div>

                    {/* Dashed Vertical Tree for Sunnah & Jamat */}
                    <div className="ml-4 space-y-3 border-l-2 border-dashed border-[#b6d9c3] pl-4">
                      <button
                        type="button"
                        onClick={() => toggleBooleanField(getSunnahField(meta.key))}
                        className="flex w-full items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            sunnah
                              ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                              : "border-[#d8d2c5] bg-white text-transparent"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#1a241d]">
                              সুন্নত
                            </p>
                            <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-semibold text-[#0e5b3a]">
                              +{toBanglaNumber(meta.key === "fajr" ? 5 : 2)}{" "}
                              পয়েন্ট
                            </span>
                          </div>
                          <p className="text-xs text-[#667068]">
                            {meta.sunnahHintBn}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleBooleanField(getJamatField(meta.key))}
                        className="flex w-full items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                            jamat
                              ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                              : "border-[#d8d2c5] bg-white text-transparent"
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#1a241d]">
                              জামাতের সাথে আদায়
                            </p>
                            {gender === "male" ? (
                              <span className="rounded-full bg-[#e7f3ec] px-2 py-0.5 text-[10px] font-semibold text-[#0e5b3a]">
                                +{toBanglaNumber(meta.key === "fajr" ? 5 : 1)}{" "}
                                পয়েন্ট
                              </span>
                            ) : (
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-[#667068]">
                                ঐচ্ছিক
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#667068]">
                            {gender === "female"
                              ? "সময়মতো আদায়েই পূর্ণ পয়েন্ট (পরিবারের সাথে জামাত ঐচ্ছিক)"
                              : "মসজিদে তাকবীরে উলার সাথে জামাতে"}
                          </p>
                        </div>
                      </button>

                      {meta.key === "fajr" && (
                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d8ebdf] bg-[#e7f3ec] px-3 py-2.5">
                          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold text-[#1a241d]">
                            <BookOpen className="h-4 w-4 shrink-0 text-[#0e5b3a]" />
                            ফজরের পরের বিশেষ জিকির ও দোয়া
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveAmal(0);
                              setReaderOpen(true);
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#0e5b3a] px-3.5 py-1 text-[11px] font-bold text-white transition-colors hover:bg-[#0b492e] active:scale-95"
                          >
                            পড়ুন
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Extra Daily Activities Card (Quran, Hadith, Nafl = 5 pts) */}
      <div className="mb-card p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
              <BookHeart className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-bold text-[#1a241d]">
                অন্যান্য আমল
              </h2>
              <p className="text-xs text-[#667068]">
                দৈনিক তিলাওয়াত, হাদীস ও নফল (সর্বোচ্চ{" "}
                {toBanglaNumber(EXTRA_AMALS_MAX_POINTS)} পয়েন্ট)
              </p>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-bold text-[#0e5b3a]">
            {toBanglaNumber(extraPoints)}/
            {toBanglaNumber(EXTRA_AMALS_MAX_POINTS)} পয়েন্ট
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          {EXTRA_AMAL_METADATA.map((item) => {
            const Icon = EXTRA_AMAL_ICONS[item.key];
            const checked = Boolean(log[item.key]);
            const earned = checked ? item.points : 0;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleExtraAmal(item.key)}
                aria-pressed={checked}
                className={`flex w-full items-center justify-between gap-2.5 rounded-2xl border p-3 text-left transition-colors active:scale-[0.99] sm:gap-3 sm:p-3.5 ${
                  checked
                    ? "border-[#bfe0cc] bg-[#f4faf6]"
                    : "border-[#ebe6da] bg-white hover:border-[#0e5b3a]/35"
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                      checked
                        ? "bg-[#0e5b3a] text-white"
                        : "bg-[#e7f3ec] text-[#0e5b3a]"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold text-[#1a241d] sm:text-base">
                        {item.labelBn}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          checked
                            ? "bg-[#e7f3ec] text-[#0e5b3a]"
                            : "bg-stone-100 text-[#667068]"
                        }`}
                      >
                        {toBanglaNumber(earned)}/{toBanglaNumber(item.points)}{" "}
                        পয়েন্ট
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#667068]">
                      {item.hintBn}
                    </p>
                  </div>
                </div>

                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors ${
                    checked
                      ? "border-[#0e5b3a] bg-[#0e5b3a] text-white shadow-sm"
                      : "border-[#d8d2c5] bg-white text-transparent"
                  }`}
                >
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily reflection note */}
      <div className="mb-card p-4">
        <button
          type="button"
          onClick={() => setIsNoteOpen((prev) => !prev)}
          aria-expanded={isNoteOpen}
          className="flex w-full items-center justify-between gap-3 text-left"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e7f3ec] text-[#0e5b3a]">
              <PencilLine className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold text-[#1a241d]">
                আজকের সংক্ষিপ্ত নোট (ঐচ্ছিক)
              </span>
              <span className="mt-0.5 block truncate text-[11px] text-[#667068]">
                {note.trim()
                  ? "নোটটি সংরক্ষিত আছে — দেখতে ট্যাপ করুন"
                  : "অনুভূতি বা শিক্ষা লিখে রাখুন"}
              </span>
            </span>
          </span>
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#667068]">
            {isNoteOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </button>

        {isNoteOpen && (
          <div className="mt-3">
            <textarea
              value={note}
              maxLength={500}
              rows={3}
              onChange={(event) =>
                onChangeLog({ ...log, note: event.target.value })
              }
              placeholder="আজকের নামাজ বা আমল নিয়ে কোনো অনুভূতি বা শিক্ষা..."
              className="w-full resize-none rounded-xl border border-[#e8e3d7] bg-[#faf8f3] p-3 text-sm text-[#1a241d] outline-none transition-colors placeholder:text-[#667068]/70 focus:border-[#0e5b3a] focus:bg-white"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px] text-[#667068]">
              <span>স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে</span>
              <span>{toBanglaNumber(note.length)}/৫০০</span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Dua Footer matching reference image 505.jpg */}
      <footer className="pt-2 text-center">
        <p className="text-lg font-semibold text-[#667068]" dir="rtl">
          اللَّهُمَّ تَقَبَّلْ مِنَّا
        </p>
        <p className="mt-1 text-xs text-[#667068]">
          হে আল্লাহ, আমাদের নামাজগুলো কবুল করুন
        </p>
      </footer>

      {/* Post-Fajr adhkar reader */}
      {readerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="fazr-amal-title"
          onClick={() => setReaderOpen(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="mb-card flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl sm:max-h-[85vh] sm:rounded-3xl"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#ebe6da] p-4 sm:p-5">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0e5b3a]">
                  ফজরের পরের আমল
                </p>
                <h3
                  id="fazr-amal-title"
                  className="mt-0.5 truncate text-base font-bold text-[#1a241d] sm:text-lg"
                >
                  {FAZR_AMAL[activeAmal].titleBn}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#667068]">
                  {FAZR_AMAL[activeAmal].summaryBn}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReaderOpen(false)}
                aria-label="বন্ধ করুন"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#667068] transition-colors hover:bg-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex gap-1.5 overflow-x-auto border-b border-[#ebe6da] px-4 py-2">
              {FAZR_AMAL.map((amal, index) => (
                <button
                  key={amal.id}
                  type="button"
                  onClick={() => setActiveAmal(index)}
                  aria-pressed={activeAmal === index}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    activeAmal === index
                      ? "border-[#0e5b3a] bg-[#0e5b3a] text-white"
                      : "border-[#e8e3d7] bg-[#faf8f3] text-[#667068]"
                  }`}
                >
                  {toBanglaNumber(index + 1)}. {amal.shortBn}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              <p
                dir="rtl"
                lang="ar"
                className="rounded-2xl border border-[#d8ebdf] bg-[#faf8f3] p-4 text-right text-[19px] leading-[2.1] text-[#1a241d] sm:text-[21px]"
              >
                {FAZR_AMAL[activeAmal].arabic}
              </p>

              {FAZR_AMAL[activeAmal].repeatBn && (
                <span className="mt-2 inline-block rounded-full bg-[#e7f3ec] px-2.5 py-1 text-[11px] font-semibold text-[#0e5b3a]">
                  {FAZR_AMAL[activeAmal].repeatBn}
                </span>
              )}

              <div className="mt-3 space-y-2.5">
                <div>
                  <p className="text-[11px] font-bold text-[#0e5b3a]">উচ্চারণ</p>
                  <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-[#1a241d]">
                    {FAZR_AMAL[activeAmal].pronunciationBn}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-[#0e5b3a]">অর্থ</p>
                  <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-[#667068]">
                    {FAZR_AMAL[activeAmal].translationBn}
                  </p>
                </div>
                <p className="text-[11px] font-medium text-[#667068]">
                  সূত্র: {FAZR_AMAL[activeAmal].sourceBn}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-[#ebe6da] p-3 sm:p-4">
              <button
                type="button"
                disabled={activeAmal === 0}
                onClick={() => setActiveAmal((index) => Math.max(0, index - 1))}
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#e8e3d7] px-3 text-xs font-semibold text-[#667068] transition-colors disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                আগের
              </button>
              <span className="text-[11px] font-semibold text-[#667068]">
                {toBanglaNumber(activeAmal + 1)} / {toBanglaNumber(FAZR_AMAL.length)}
              </span>
              <button
                type="button"
                disabled={activeAmal === FAZR_AMAL.length - 1}
                onClick={() =>
                  setActiveAmal((index) =>
                    Math.min(FAZR_AMAL.length - 1, index + 1)
                  )
                }
                className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-[#e8e3d7] px-3 text-xs font-semibold text-[#667068] transition-colors disabled:opacity-40"
              >
                পরের
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
