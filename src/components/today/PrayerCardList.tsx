"use client";

import { memo, useEffect, useState, type ReactNode } from "react";
import {
  BookOpen,
  BookOpenText,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  Lock,
  Sparkles,
} from "lucide-react";
import { SmoothCollapse } from "@/components/ui";
import {
  formatMinutesRemainingBn,
  getActivePrayerInfo,
  type ActivePrayerInfo,
} from "@/lib/prayerTimes";
import {
  calculateExtraAmalsPoints,
  calculateWaqtPoints,
  getJamatField,
  getStatusField,
  getSunnahField,
  getWaqtMaxPoints,
  hasAnyNaflDone,
  isPrayerDone,
  toBanglaNumber,
} from "@/lib/scoring";
import {
  DailyPrayerLog,
  EXTRA_AMAL_METADATA,
  EXTRA_AMALS_MAX_POINTS,
  ExtraAmalKey,
  Gender,
  NAFL_SUBITEMS,
  NaflDetailKey,
  PRAYER_METADATA,
  PRAYER_STATUS_LABELS,
  PrayerName,
  PrayerStatus,
} from "@/types/amal";
import { MORNING_EVENING_DUA_PDF_URL } from "@/data/adhkarSets";
import { SURAH_COLLECTION, type SurahKey } from "@/data/surahs";
import { SurahReaderModal } from "@/components/today/SurahReaderModal";
import { CustomAmalCard } from "@/components/today/CustomAmalCard";

type SectionFilter = "all" | "salah" | "extras" | "surah" | "azkar";

interface ReaderPromptRowProps {
  labelBn: string;
  onRead?: () => void;
  href?: string;
  actionLabelBn?: string;
}

function ReaderPromptRow({
  labelBn,
  onRead,
  href,
  actionLabelBn = "পড়ুন ↗",
}: ReaderPromptRowProps) {
  const rowClasses =
    "group flex min-h-10 w-full items-center justify-between gap-3 border-t border-border/70 py-2 text-left text-sm text-muted transition-colors hover:text-accent";
  const content = (
    <>
      <span className="min-w-0 truncate border-b border-transparent group-hover:border-accent-line">
        {labelBn}
      </span>
      <span className="shrink-0 text-[12px] text-text-3 transition-colors group-hover:text-accent">
        {actionLabelBn}
      </span>
    </>
  );

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={rowClasses}
      >
        {content}
      </a>
    );
  }

  return (
    <button type="button" onClick={onRead} className={rowClasses}>
      {content}
    </button>
  );
}

function getMissingWaqtHints(
  status: PrayerStatus,
  sunnah: boolean,
  jamat: boolean,
  gender: Gender
): string[] {
  if (status === "pending" || status === "excused") return [];
  const hints: string[] = [];
  if (!sunnah) hints.push("সুন্নত বাকি");
  if (status === "ontime" && gender !== "female" && !jamat) {
    hints.push("জামাত বাকি");
  }
  return hints;
}

interface PrayerCardListProps {
  userId: string;
  log: DailyPrayerLog;
  gender: Gender;
  readOnly?: boolean;
  isOffline?: boolean;
  savingState: "idle" | "saving" | "saved" | "offline" | "error";
  onChangeLog: (
    updater: DailyPrayerLog | ((prev: DailyPrayerLog) => DailyPrayerLog)
  ) => void;
  onRetrySave?: () => void;
  railClock?: ReactNode;
  railBanner?: ReactNode;
}

export const PrayerCardList = memo(function PrayerCardList({
  userId,
  log,
  gender,
  readOnly = false,
  isOffline = false,
  savingState,
  onChangeLog,
  onRetrySave,
  railClock,
  railBanner,
}: PrayerCardListProps) {
  const [sectionFilter, setSectionFilter] = useState<SectionFilter>("all");
  const [expandedPrayers, setExpandedPrayers] = useState<Record<PrayerName, boolean>>({
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false,
  });
  const [naflExpanded, setNaflExpanded] = useState(false);
  const [isNoteOpen, setIsNoteOpen] = useState(() => Boolean(log.note));
  const [activeSurah, setActiveSurah] = useState<SurahKey | null>(null);
  const [livePrayerInfo, setLivePrayerInfo] = useState<ActivePrayerInfo | null>(
    null
  );
  const note = log.note ?? "";

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) setLivePrayerInfo(getActivePrayerInfo(new Date()));
    };
    queueMicrotask(refresh);
    const id = setInterval(refresh, 30_000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const pendingReminderKey =
    !readOnly &&
    livePrayerInfo?.currentKey &&
    livePrayerInfo.secondsRemaining <= 45 * 60 &&
    log[getStatusField(livePrayerInfo.currentKey)] === "pending"
      ? livePrayerInfo.currentKey
      : null;

  const extraPoints = calculateExtraAmalsPoints(log);
  const allPrayersOpen = PRAYER_METADATA.every(
    (meta) => expandedPrayers[meta.key]
  );

  function togglePrayerExpand(key: PrayerName) {
    setExpandedPrayers((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function setAllPrayersExpanded(open: boolean) {
    setExpandedPrayers({
      fajr: open,
      dhuhr: open,
      asr: open,
      maghrib: open,
      isha: open,
    });
  }

  function jumpToPrayer(key: PrayerName) {
    setSectionFilter("all");
    setExpandedPrayers((prev) => ({ ...prev, [key]: true }));
    const el = document.getElementById(`waqt-${key}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleExtraAmal(key: ExtraAmalKey) {
    if (readOnly) return;
    if (key === "nafl_prayer") {
      const wasDone = hasAnyNaflDone(log);
      onChangeLog((prev) => {
        const nextNafl = !hasAnyNaflDone(prev);
        return {
          ...prev,
          nafl_prayer: nextNafl,
          nafl_details: nextNafl ? prev.nafl_details : {},
        };
      });
      setNaflExpanded(!wasDone);
      return;
    }
    onChangeLog((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }

  function toggleNaflSubitem(subKey: NaflDetailKey) {
    if (readOnly) return;
    onChangeLog((prev) => {
      const currentDetails = prev.nafl_details ?? {};
      const nextDetails = {
        ...currentDetails,
        [subKey]: !currentDetails[subKey],
      };
      const anySub = NAFL_SUBITEMS.some((item) => Boolean(nextDetails[item.key]));
      return {
        ...prev,
        nafl_details: nextDetails,
        nafl_prayer: anySub,
      };
    });
  }

  const statusChoices: PrayerStatus[] =
    gender === "female"
      ? ["ontime", "late", "qaza", "excused"]
      : ["ontime", "late", "qaza"];

  function updatePrayerStatus(prayer: PrayerName, status: PrayerStatus) {
    if (readOnly) return;
    const statusField = getStatusField(prayer);
    const sunnahField = getSunnahField(prayer);
    const jamatField = getJamatField(prayer);

    onChangeLog((prev) => ({
      ...prev,
      [statusField]: status,
      ...(status === "pending" || status === "excused"
        ? { [jamatField]: false }
        : {}),
      ...(status === "pending" ? { [sunnahField]: false } : {}),
    }));
  }

  function toggleQuickDone(prayer: PrayerName) {
    if (readOnly) return;
    const statusField = getStatusField(prayer);
    const sunnahField = getSunnahField(prayer);
    const jamatField = getJamatField(prayer);
    const wasDone = isPrayerDone(log[statusField]);

    onChangeLog((prev) => {
      const nextStatus: PrayerStatus = isPrayerDone(prev[statusField])
        ? "pending"
        : "ontime";
      return {
        ...prev,
        [statusField]: nextStatus,
        ...(nextStatus === "pending"
          ? { [jamatField]: false, [sunnahField]: false }
          : {}),
      };
    });

    if (!wasDone && typeof navigator !== "undefined") {
      try {
        navigator.vibrate?.(8);
      } catch {
        // Ignore browsers blocking vibration.
      }
    }
    setExpandedPrayers((prev) => ({ ...prev, [prayer]: !wasDone }));
  }

  function toggleBooleanField(
    field: ReturnType<typeof getSunnahField> | ReturnType<typeof getJamatField>
  ) {
    if (readOnly) return;
    const prayer = field.split("_")[0] as PrayerName;
    const statusField = getStatusField(prayer);

    onChangeLog((prev) => {
      const currentStatus = prev[statusField];
      const nextValue = !prev[field];
      return {
        ...prev,
        [field]: nextValue,
        ...(nextValue && currentStatus === "pending"
          ? { [statusField]: "ontime" as PrayerStatus }
          : {}),
      };
    });
  }

  const showSalah = sectionFilter === "all" || sectionFilter === "salah";
  const showExtras = sectionFilter === "all" || sectionFilter === "extras";
  const showSurahs = sectionFilter === "all" || sectionFilter === "surah";
  const showAzkar = sectionFilter === "all" || sectionFilter === "azkar";

  return (
    <div className="pb-10 lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start lg:gap-12 lg:pt-10">
      {/* Left rail: the live waqt readout leads on phones so the next prayer and
          the checklist stay within one screen. */}
      <aside className="space-y-3 pt-3 lg:sticky lg:top-6 lg:space-y-6 lg:pt-0" aria-label="ওয়াক্ত সূচি ও সময়">
        {railClock}

        <div className="space-y-3">
          <div className="hidden items-baseline justify-between text-[12px] font-medium text-text-3 lg:flex">
            <span>সূচি</span>
            <span className="tabular-nums">০১ — ০৫</span>
          </div>

          <div
            className="segmented-rail grid w-full grid-cols-5 lg:grid-cols-2 lg:gap-1 lg:rounded-[14px] lg:p-1"
            role="group"
            aria-label="আমলের বিভাগ"
          >
            {(
              [
                { id: "all", label: "সব" },
                { id: "salah", label: "নামাজ" },
                { id: "extras", label: "নফল" },
                { id: "surah", label: "সূরা" },
                { id: "azkar", label: "জিকির" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSectionFilter(tab.id)}
                aria-pressed={sectionFilter === tab.id}
                className={`segmented-tab px-1.5 text-[12px] lg:min-h-[36px] lg:rounded-[10px] lg:px-2 ${
                  tab.id === "all" ? "lg:col-span-2" : ""
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 5-Waqt Jump Rail */}
          <nav
            aria-label="ওয়াক্তে যান"
            className="hidden lg:flex lg:flex-col lg:gap-0"
          >
            {PRAYER_METADATA.map((meta, idx) => {
              const done = isPrayerDone(log[getStatusField(meta.key)]);
              const expanded = expandedPrayers[meta.key];
              return (
                <button
                  key={meta.key}
                  type="button"
                  onClick={() => jumpToPrayer(meta.key)}
                  data-completed={done ? "true" : "false"}
                  data-active={expanded ? "true" : "false"}
                  className="jump-btn shrink-0 rounded-md border border-border px-2.5 py-1.5 text-left lg:rounded-none lg:border-0 lg:px-0.5 lg:py-1.5"
                >
                  <span className="text-[13px] tabular-nums">
                    ০{toBanglaNumber(idx + 1)}
                  </span>
                  <span className="j-line hidden lg:block" aria-hidden="true" />
                  <span className="text-[13px] font-medium">{meta.labelBn}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {railBanner}
      </aside>

      {/* Main editorial stream — hairline chapters directly on the canvas */}
      <div className="mt-4 min-w-0 lg:mt-0">
        {readOnly && (
          <div
            role="status"
            className="mb-4 flex items-center gap-2 border-b border-border pb-3 text-sm text-warning"
          >
            <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="leading-snug">
              আগের দিনের হিসাব (শুধু দেখার জন্য — ফজরের পর আগের দিন লক হয়ে যায়)।
            </p>
          </div>
        )}

        <span className="sr-only" role="status" aria-live="polite">
          {savingState === "saving"
            ? "আমল সংরক্ষণ হচ্ছে"
            : savingState === "saved"
              ? "আমল সংরক্ষিত হয়েছে"
              : savingState === "offline"
                ? "অফলাইনে ফোনে সংরক্ষিত হয়েছে, নেট পেলে সিঙ্ক হবে"
                : savingState === "error"
                  ? "আমল সংরক্ষণ ব্যর্থ হয়েছে"
                  : isOffline
                    ? "অফলাইন মোডে আছেন"
                    : ""}
        </span>

        {/* Slim utility row: section context + save feedback left, expand control right */}
        {(showSalah || savingState !== "idle" || isOffline) && (
          <div className="flex items-center justify-between gap-3 pb-1">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              {showSalah ? (
                <span className="text-[12px] font-semibold text-text-3">
                  পাঁচ ওয়াক্ত নামাজ
                </span>
              ) : null}
              {savingState === "saving" && (
                <span className="text-[12px] text-muted">সংরক্ষণ হচ্ছে...</span>
              )}
              {savingState === "saved" && (
                <span className="text-[12px] font-semibold text-accent">
                  সংরক্ষিত ✓
                </span>
              )}
              {savingState === "offline" && (
                <span className="text-[12px] font-semibold text-accent">
                  অফলাইনে ফোনে সংরক্ষিত ✓ (নেট পেলেই সিঙ্ক হবে)
                </span>
              )}
              {isOffline && savingState !== "offline" && (
                <span className="inline-flex items-center gap-1.5 text-[12px] text-text-3">
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-border-strong"
                  />
                  অফলাইন
                </span>
              )}
              {savingState === "error" && (
                <span className="inline-flex items-center gap-2 text-[12px] text-danger">
                  <span>সংরক্ষণ ব্যর্থ</span>
                  {onRetrySave && (
                    <button
                      type="button"
                      onClick={onRetrySave}
                      className="action-pill border-danger/40 text-danger"
                    >
                      আবার চেষ্টা করুন
                    </button>
                  )}
                </span>
              )}
            </div>

            {showSalah && (
              <button
                type="button"
                onClick={() => setAllPrayersExpanded(!allPrayersOpen)}
                className="action-pill ml-auto hidden shrink-0 lg:inline-flex"
              >
                {allPrayersOpen ? "সব বন্ধ করুন" : "সব খুলুন"}
              </button>
            )}
          </div>
        )}

        {/* Pending active waqt ending-soon reminder banner */}
        {showSalah && pendingReminderKey && livePrayerInfo && (
          <div
            role="status"
            className={`mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-[13px] ${
              livePrayerInfo.secondsRemaining <= 15 * 60
                ? "border-danger/40 bg-danger-bg text-text"
                : "border-warning/35 bg-warning-bg text-text"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2">
              <Clock3
                className={`h-4 w-4 shrink-0 ${
                  livePrayerInfo.secondsRemaining <= 15 * 60
                    ? "text-danger"
                    : "text-warning"
                }`}
                aria-hidden="true"
              />
              <p className="min-w-0 leading-snug">
                <strong>
                  {
                    PRAYER_METADATA.find((m) => m.key === pendingReminderKey)
                      ?.labelBn
                  }
                </strong>
                -এর ওয়াক্ত শেষ হতে আর{" "}
                <strong className="tabular-nums">
                  {formatMinutesRemainingBn(
                    Math.ceil(livePrayerInfo.secondsRemaining / 60)
                  )}
                </strong>{" "}
                বাকি — এখনো আদায় চিহ্নিত হয়নি।
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleQuickDone(pendingReminderKey)}
              className="button button-primary min-h-9 shrink-0 px-3 py-1.5 text-[12px]"
            >
              আদায় করেছি ✓
            </button>
          </div>
        )}

        {/* 5 Waqt Cards */}
        {showSalah && (
          <div className="mt-3 space-y-2.5">
            {PRAYER_METADATA.map((meta, idx) => {
              const status = log[getStatusField(meta.key)];
              const sunnah = log[getSunnahField(meta.key)];
              const jamat = log[getJamatField(meta.key)];
              const done = isPrayerDone(status);
              const isExpanded = expandedPrayers[meta.key];
              const statusMeta = PRAYER_STATUS_LABELS[status];
              const waqtPoints = calculateWaqtPoints(meta.key, log, gender);
              const waqtMaxPoints = getWaqtMaxPoints(meta.key);
              const missingHints = !isExpanded
                ? getMissingWaqtHints(status, sunnah, jamat, gender)
                : [];

              return (
                <article
                  key={meta.key}
                  id={`waqt-${meta.key}`}
                  data-expanded={isExpanded ? "true" : "false"}
                  className={`surface scroll-mt-6 rounded-2xl transition-colors ${
                    isExpanded
                      ? "border-accent-line"
                      : done
                        ? "border-accent-line/50 bg-accent-soft/20"
                        : ""
                  }`}
                >
                  {/* Spacious waqt card header — zero text truncation */}
                  <div className="flex items-start gap-2.5 p-3.5 sm:items-center sm:gap-3 sm:p-4">
                    <button
                      type="button"
                      aria-label={
                        done
                          ? `${meta.labelBn} আদায় চিহ্নিত আছে, বাতিল করতে ট্যাপ করুন`
                          : `${meta.labelBn} পূর্ণ করুন`
                      }
                      aria-pressed={done}
                      onClick={() => toggleQuickDone(meta.key)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    >
                      <span
                        aria-hidden="true"
                        className={`flex h-[26px] w-[26px] items-center justify-center rounded-[8px] border-[1.5px] transition-colors ${
                          done
                            ? "border-accent bg-accent text-accent-ink"
                            : "border-border-strong bg-surface-2 text-transparent hover:border-accent"
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                    </button>

                    <h2 className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => togglePrayerExpand(meta.key)}
                        aria-expanded={isExpanded}
                        className="group w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 flex-wrap items-center gap-2">
                            <span className="text-[12px] font-medium tabular-nums text-text-3">
                              ০{toBanglaNumber(idx + 1)}
                            </span>
                            <span className="text-[17px] font-semibold leading-snug tracking-tight text-text transition-colors group-hover:text-accent">
                              {meta.labelBn}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                done
                                  ? "bg-accent-soft text-accent"
                                  : "bg-surface-2 text-text-3"
                              }`}
                            >
                              {statusMeta.labelBn}
                            </span>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <span
                              className={`text-[13px] font-semibold tabular-nums ${
                                done ? "text-accent" : "text-text-3"
                              }`}
                            >
                              {toBanglaNumber(waqtPoints)}/{toBanglaNumber(waqtMaxPoints)}
                            </span>
                            <ChevronDown
                              className={`h-4 w-4 text-text-3 transition-transform duration-300 ${
                                isExpanded ? "rotate-180 text-accent" : ""
                              }`}
                              aria-hidden="true"
                            />
                          </div>
                        </div>

                        <p className="mt-1 text-[12px] leading-relaxed text-muted">
                          {meta.fardRakatBn} · {meta.timeHintBn}
                          {missingHints.map((hint) => (
                            <span
                              key={hint}
                              className="font-semibold text-warning"
                            >
                              {" · "}
                              {hint}
                            </span>
                          ))}
                        </p>
                      </button>
                    </h2>
                  </div>

                  {/* Expanded Sub-tree (smooth collapse) */}
                  <SmoothCollapse open={isExpanded}>
                    <div className="px-4 pb-4 pt-1 sm:px-5 sm:pb-5">
                      <div className="space-y-5 border-t border-border/70 pt-4">
                        <fieldset>
                          <legend className="mb-2.5 text-[13px] font-medium text-text-3">
                            {meta.labelBn} কীভাবে আদায় করেছেন?
                          </legend>
                          <div className="flex flex-wrap gap-2">
                            {statusChoices.map((choice) => (
                              <label key={choice} className="control-option">
                                <input
                                  type="radio"
                                  name={`${meta.key}-status`}
                                  checked={status === choice}
                                  onChange={() =>
                                    updatePrayerStatus(meta.key, choice)
                                  }
                                />
                                <span>{PRAYER_STATUS_LABELS[choice].labelBn}</span>
                              </label>
                            ))}
                          </div>
                        </fieldset>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <button
                            type="button"
                            onClick={() =>
                              toggleBooleanField(getSunnahField(meta.key))
                            }
                            aria-pressed={sunnah}
                            className="flex items-start gap-3 border-t border-border/70 pt-3 text-left transition-colors hover:text-accent"
                          >
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
                                sunnah
                                  ? "border-accent bg-accent text-accent-ink"
                                  : "border-border-strong bg-transparent text-transparent"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[15px] font-semibold text-text">
                                  সুন্নত
                                </span>
                                <span
                                  className={`font-mono text-[12px] tabular-nums ${
                                    sunnah ? "font-semibold text-accent" : "text-text-3"
                                  }`}
                                >
                                  +{toBanglaNumber(meta.key === "fajr" ? 5 : 2)} পয়েন্ট
                                </span>
                              </div>
                              <p className="mt-0.5 text-[13px] text-muted">
                                {meta.sunnahHintBn}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              toggleBooleanField(getJamatField(meta.key))
                            }
                            aria-pressed={jamat}
                            className="flex items-start gap-3 border-t border-border/70 pt-3 text-left transition-colors hover:text-accent"
                          >
                            <span
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
                                jamat
                                  ? "border-accent bg-accent text-accent-ink"
                                  : "border-border-strong bg-transparent text-transparent"
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[15px] font-semibold text-text">
                                  জামাতের সাথে আদায়
                                </span>
                                {gender === "male" ? (
                                  <span
                                    className={`text-[12px] tabular-nums ${
                                      jamat ? "font-semibold text-accent" : "text-text-3"
                                    }`}
                                  >
                                    +{toBanglaNumber(meta.key === "fajr" ? 5 : 1)} পয়েন্ট
                                  </span>
                                ) : (
                                  <span className="text-[12px] text-text-3">ঐচ্ছিক</span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[13px] text-muted">
                                {gender === "female"
                                  ? "সময়মতো আদায়েই পূর্ণ পয়েন্ট"
                                  : "মসজিদে তাকবীরে উলার সাথে জামাতে"}
                              </p>
                            </div>
                          </button>
                        </div>

                        {meta.key === "fajr" && (
                          <div className="pt-1">
                            <ReaderPromptRow
                              labelBn="ফজরের পরের বিশেষ জিকির ও দোয়া (PDF)"
                              href={MORNING_EVENING_DUA_PDF_URL}
                              actionLabelBn="PDF খুলুন ↗"
                            />
                            <ReaderPromptRow
                              labelBn="সূরা ইয়াসিন তিলাওয়াত (৮৩ আয়াত)"
                              onRead={() => setActiveSurah("yasin")}
                            />
                          </div>
                        )}

                        {meta.key === "maghrib" && (
                          <div className="pt-1">
                            <ReaderPromptRow
                              labelBn="সূরা ওয়াকিয়া তিলাওয়াত (৯৬ আয়াত)"
                              onRead={() => setActiveSurah("waqiah")}
                            />
                            <ReaderPromptRow
                              labelBn="মাগরিবের পরের দুআ ও জিকির (PDF)"
                              href={MORNING_EVENING_DUA_PDF_URL}
                              actionLabelBn="PDF খুলুন ↗"
                            />
                          </div>
                        )}

                        {meta.key === "isha" && (
                          <div className="space-y-3 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                onChangeLog((prev) => ({
                                  ...prev,
                                  witr_done: !prev.witr_done,
                                }))
                              }
                              aria-pressed={log.witr_done}
                              className="flex w-full items-center gap-3 border-t border-border/70 pt-3 text-left"
                            >
                              <span
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
                                  log.witr_done
                                    ? "border-accent bg-accent text-accent-ink"
                                    : "border-border-strong bg-transparent text-transparent"
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                              </span>
                              <span className="text-[15px] font-medium text-text">
                                বিতর নামাজ
                              </span>
                              <span className="ml-auto text-[13px] text-text-3">
                                এশার পর বা শেষ রাতে
                              </span>
                            </button>

                            <ReaderPromptRow
                              labelBn="সূরা মুলক তিলাওয়াত (৩০ আয়াত)"
                              onRead={() => setActiveSurah("mulk")}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </SmoothCollapse>
                </article>
              );
            })}
          </div>
        )}

        {/* Extra Daily Activities Chapter (boxless hairline chapter) */}
        {showExtras && (
          <section className="hairline-chapter">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="eyebrow">
                  <span className="eyebrow-rule" aria-hidden="true" />
                  <span>তিলাওয়াত, হাদীস ও নফল</span>
                </p>
                <h2 className="section-title">অন্যান্য আমল</h2>
              </div>
              <span className="text-[13px] tabular-nums text-accent">
                {toBanglaNumber(extraPoints)} / {toBanglaNumber(EXTRA_AMALS_MAX_POINTS)} পয়েন্ট
              </span>
            </div>

            <div className="mt-5">
              {EXTRA_AMAL_METADATA.map((item) => {
                const checked =
                  item.key === "nafl_prayer"
                    ? hasAnyNaflDone(log)
                    : Boolean(log[item.key]);
                const earned = checked ? item.points : 0;
                const isNafl = item.key === "nafl_prayer";
                const naflCount = NAFL_SUBITEMS.filter(
                  (s) => log.nafl_details?.[s.key]
                ).length;

                return (
                  <div
                    key={item.key}
                    data-expanded={isNafl && naflExpanded ? "true" : "false"}
                    className="hairline-item py-2.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <button
                          type="button"
                          aria-label={`${item.labelBn} সম্পন্ন হিসেবে চিহ্নিত করুন`}
                          onClick={() => toggleExtraAmal(item.key)}
                          aria-pressed={checked}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg"
                        >
                          <span
                            aria-hidden="true"
                            className={`flex h-5 w-5 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
                              checked
                                ? "border-accent bg-accent text-accent-ink"
                                : "border-border-strong bg-transparent text-transparent"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" strokeWidth={3} />
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            isNafl
                              ? setNaflExpanded((prev) => !prev)
                              : toggleExtraAmal(item.key)
                          }
                          className="min-w-0 flex-1 text-left"
                        >
                          <p className="text-[15px] font-semibold text-text">
                            {item.labelBn}
                          </p>
                          <p className="truncate text-[13px] text-muted">
                            {isNafl && naflCount > 0
                              ? `${toBanglaNumber(naflCount)}টি নফল নামাজ আদায় হয়েছে`
                              : item.hintBn}
                          </p>
                        </button>
                      </div>

                      <div className="flex shrink-0 items-center gap-3">
                        <span
                          className={`text-[13px] tabular-nums ${
                            checked ? "text-accent" : "text-text-3"
                          }`}
                        >
                          {toBanglaNumber(earned)}/{toBanglaNumber(item.points)}
                        </span>

                        {isNafl && (
                          <button
                            type="button"
                            aria-label="নফল নামাজের তালিকা"
                            aria-expanded={naflExpanded}
                            onClick={() => setNaflExpanded((prev) => !prev)}
                            className="flex h-9 w-9 items-center justify-center rounded-full text-text-3 transition-colors hover:text-text"
                          >
                            <ChevronDown
                              className={`h-4 w-4 transition-transform duration-300 ${
                                naflExpanded ? "rotate-180 text-accent" : ""
                              }`}
                              aria-hidden="true"
                            />
                          </button>
                        )}
                      </div>
                    </div>

                    {isNafl && (
                      <SmoothCollapse open={naflExpanded}>
                        <div className="pt-3">
                          <div className="space-y-2 border-t border-border/70 pt-3 pl-8">
                            {NAFL_SUBITEMS.map((sub) => {
                              const subChecked = Boolean(
                                log.nafl_details?.[sub.key]
                              );
                              return (
                                <button
                                  key={sub.key}
                                  type="button"
                                  onClick={() => toggleNaflSubitem(sub.key)}
                                  aria-pressed={subChecked}
                                  className="flex w-full items-center gap-3 py-1 text-left"
                                >
                                  <span
                                    className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border-[1.5px] transition-colors ${
                                      subChecked
                                        ? "border-accent bg-accent text-accent-ink"
                                        : "border-border-strong bg-transparent text-transparent"
                                    }`}
                                  >
                                    <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
                                  </span>
                                  <span className="text-sm font-medium text-text">
                                    {sub.labelBn}
                                  </span>
                                  <span className="truncate text-[13px] text-text-3">
                                    — {sub.hintBn}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </SmoothCollapse>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Surahs & Morning/Evening Dua Icon Grid */}
        {(showSurahs || showAzkar) && (
          <section className="mt-7">
            <div className="mb-3.5 flex items-baseline justify-between gap-3">
              <div>
                <p className="eyebrow mb-1">
                  <span className="eyebrow-rule" aria-hidden="true" />
                  <span>তিলাওয়াত ও হেফাজতের দুআ</span>
                </p>
                <h2 className="section-title">
                  {showSurahs && showAzkar
                    ? "ফজিলতপূর্ণ সূরা ও দুআ"
                    : showSurahs
                      ? "ফজিলতপূর্ণ সূরাসমূহ"
                      : "সকাল-সন্ধ্যার দুআ"}
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
              {showSurahs &&
                (
                  [
                    {
                      key: "yasin",
                      icon: BookOpen,
                      tint: "bg-accent-soft text-accent",
                    },
                    {
                      key: "waqiah",
                      icon: BookOpenText,
                      tint: "bg-warning-bg text-warning",
                    },
                    {
                      key: "mulk",
                      icon: Sparkles,
                      tint: "bg-success-bg text-success",
                    },
                  ] as const
                ).map(({ key, icon: TileIcon, tint }) => {
                  const surah = SURAH_COLLECTION[key];
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setActiveSurah(key)}
                      className="surface flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left transition-colors hover:border-accent-line"
                    >
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${tint}`}
                      >
                        <TileIcon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[14px] font-semibold leading-snug text-text">
                          {surah.nameBn}
                        </p>
                        <p className="mt-0.5 text-[12px] text-muted">
                          {surah.prayerBn} · {toBanglaNumber(surah.totalAyahs)} আয়াত
                        </p>
                      </div>
                    </button>
                  );
                })}

              {showAzkar && (
                <a
                  href={MORNING_EVENING_DUA_PDF_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="surface flex flex-col items-start gap-2.5 rounded-2xl p-3.5 text-left transition-colors hover:border-accent-line"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <FileText className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[14px] font-semibold leading-snug text-text">
                      সকাল-সন্ধ্যার দুআ
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted">
                      PDF খুলুন ↗
                    </p>
                  </div>
                </a>
              )}
            </div>
          </section>
        )}

        {/* User's Personal Custom Amals Chapter */}
        {showExtras && (
          <CustomAmalCard
            userId={userId}
            dateStr={log.log_date}
            readOnly={readOnly}
          />
        )}

        {/* Daily reflection note Chapter */}
        <section className="hairline-chapter">
          <button
            type="button"
            onClick={() => setIsNoteOpen((prev) => !prev)}
            aria-expanded={isNoteOpen}
            aria-controls="daily-note"
            className="flex w-full items-center justify-between gap-3 text-left"
          >
            <div>
              <p className="eyebrow">
                <span className="eyebrow-rule" aria-hidden="true" />
                <span>দিনের অনুভূতি</span>
              </p>
              <h2 className="section-title">আজকের নোট (ঐচ্ছিক)</h2>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-text-3 transition-transform duration-300 ${
                isNoteOpen ? "rotate-180 text-accent" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          <SmoothCollapse open={isNoteOpen}>
            <div id="daily-note" className="pt-4">
              <label htmlFor="daily-reflection" className="sr-only">
                আজকের নোট
              </label>
              <textarea
                id="daily-reflection"
                value={note}
                maxLength={500}
                rows={3}
                readOnly={readOnly}
                disabled={readOnly}
                onChange={(event) => {
                  if (readOnly) return;
                  const nextNote = event.target.value;
                  onChangeLog((prev) => ({ ...prev, note: nextNote }));
                }}
                placeholder="আজকের নামাজ বা আমল নিয়ে কোনো অনুভূতি বা শিক্ষা..."
                className="rf-input resize-none p-3.5 text-sm disabled:cursor-not-allowed disabled:opacity-75"
              />
              <div className="mt-2 flex items-center justify-between text-[12px] text-text-3">
                <span>স্বয়ংক্রিয়ভাবে সংরক্ষিত হবে</span>
                <span className="tabular-nums">
                  {toBanglaNumber(note.length)}/৫০০
                </span>
              </div>
            </div>
          </SmoothCollapse>
        </section>

        {/* Bottom Editorial Footer (Waystone .footer) */}
        <footer className="mt-10 flex flex-col gap-2 border-t border-border pt-5 text-[12px] text-text-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span
              dir="rtl"
              lang="ar"
              className="block text-[17px] font-medium leading-relaxed text-muted"
            >
              اللَّهُمَّ تَقَبَّلْ مِنَّا
            </span>
            <span className="mt-1 block">হে আল্লাহ, আমাদের নামাজগুলো কবুল করুন</span>
          </div>
          <span>রিজালুল-ফজর · JUST IKSS</span>
        </footer>

        {activeSurah && (
          <SurahReaderModal
            surah={SURAH_COLLECTION[activeSurah]}
            onClose={() => setActiveSurah(null)}
          />
        )}
      </div>
    </div>
  );
});
