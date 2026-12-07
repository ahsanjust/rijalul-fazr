"use client";

import { memo, useId, useMemo, type CSSProperties } from "react";
import {
  getJamatField,
  getStatusField,
  getSunnahField,
  toBanglaNumber as num,
} from "@/lib/scoring";
import { bn } from "@/lib/i18n/todayBn";
import { bnP2 } from "@/lib/i18n/todayBn.part2";
import { getWaqtLogState, getWaqtPointValues } from "@/lib/todayPoints";
import {
  PRAYER_METADATA,
  type DailyPrayerLog,
  type Gender,
  type PrayerName,
  type PrayerStatus,
} from "@/types/amal";
import { haptic } from "./haptics";
import { CheckIcon, ChevronDownIcon } from "./icons";
import { StatusDot, type StatusDotKind } from "./StatusDot";
import { TodayChip } from "./TodayChip";

/** Where the waqt sits relative to "now". Computed by the parent from getPhase(). */
export type WaqtTiming = "past" | "current" | "future";

/** Spec 5.4 row states. */
export type WaqtRowVisual =
  | "future"
  | "current-unlogged"
  | "current-partial"
  | "done-full"
  | "past-partial"
  | "past-unlogged";

export interface WaqtRowProps {
  prayer: PrayerName;
  gender: Gender;
  timing: WaqtTiming;
  /** The day's log. Only this waqt's three fields are read. */
  log: Partial<DailyPrayerLog>;
  /** Points this waqt earns right now (parent computes with calculateWaqtPoints). */
  points: number;
  /** Bangla time range, e.g. "৪:৫৭ – ৬:১৫". */
  rangeBn: string;
  /** Bangla start time for the future caption, e.g. "১:১৫". */
  startBn: string;
  expanded: boolean;
  /** Sealed days: read-only, no chevron, checks become static icons. */
  sealed?: boolean;
  /** Set false if the app has no qaza mechanism feeding "কাজা নামাজ" (spec section 1). */
  qazaEnabled?: boolean;
  onExpandedChange: (prayer: PrayerName, expanded: boolean) => void;
  /** Partial log patch. Parent applies it optimistically and saves (debounced 300ms). */
  onPatch: (prayer: PrayerName, patch: Partial<DailyPrayerLog>) => void;
  /** Same handler the NowCard primary button uses. */
  onQuickLog: (prayer: PrayerName) => void;
}

export function getWaqtRowVisual(
  timing: WaqtTiming,
  logState: ReturnType<typeof getWaqtLogState>
): WaqtRowVisual {
  if (timing === "future") return "future";
  if (logState === "full") return "done-full";
  if (timing === "current") {
    return logState === "none" ? "current-unlogged" : "current-partial";
  }
  return logState === "none" ? "past-unlogged" : "past-partial";
}

const DOT_BY_VISUAL: Record<WaqtRowVisual, StatusDotKind> = {
  future: "future",
  "current-unlogged": "current",
  "current-partial": "partial",
  "done-full": "full",
  "past-partial": "partial",
  "past-unlogged": "unlogged",
};

interface FardChipOption {
  key: string;
  label: string;
  shortLabel: string;
  pts: number;
  pressed: boolean;
  tone: "brand" | "kaza";
  onToggle: () => void;
}

function WaqtRowImpl({
  prayer,
  gender,
  timing,
  log,
  points,
  rangeBn,
  startBn,
  expanded,
  sealed = false,
  qazaEnabled = true,
  onExpandedChange,
  onPatch,
  onQuickLog,
}: WaqtRowProps) {
  const bodyId = useId();
  const values = useMemo(() => getWaqtPointValues(prayer, gender), [prayer, gender]);

  const statusField = getStatusField(prayer);
  const sunnahField = getSunnahField(prayer);
  const jamatField = getJamatField(prayer);

  const status = (log[statusField] ?? "pending") as PrayerStatus;
  const sunnah = Boolean(log[sunnahField]);
  const jamat = Boolean(log[jamatField]);
  const showWitr = prayer === "isha" && values.hasWitrChip;
  const witr = showWitr && Boolean(log.witr_done);

  const logState = getWaqtLogState(log, prayer, gender);
  const visual = getWaqtRowVisual(timing, logState);
  const interactive = !sealed && timing !== "future";
  const open = interactive && expanded;

  const rakat = PRAYER_METADATA.find((m) => m.key === prayer)?.fardRakatBn ?? "";
  const waqtName = bn.waqt[prayer];

  let caption: string;
  switch (visual) {
    case "future":
      caption = bn.row.futureCaption(startBn);
      break;
    case "past-unlogged":
      caption = bn.row.pastUnlogged;
      break;
    case "past-partial":
      caption = bn.row.pastPartial;
      break;
    default:
      caption = `${rangeBn} · ${rakat}`;
  }

  const showPoints = visual !== "future" && (points > 0 || logState !== "none");
  const srState =
    visual === "done-full"
      ? bn.extra.naflSheetDone
      : visual === "current-partial"
        ? bn.row.pastPartial
        : null;

  /* ── patches ─────────────────────────────────────────────────────────── */
  const setMode = (nextStatus: PrayerStatus, nextJamat: boolean) => {
    const patch: Record<string, unknown> = {
      [statusField]: nextStatus,
      [jamatField]: nextStatus === "ontime" ? nextJamat : false,
    };
    if (nextStatus === "pending" || nextStatus === "excused") {
      patch[sunnahField] = false;
    }
    if (showWitr && nextStatus === "excused") {
      patch.witr_done = false;
    }
    onPatch(prayer, patch as Partial<DailyPrayerLog>);
  };
  const toggleSunnah = () => {
    if (status === "pending" || status === "excused") return;
    onPatch(prayer, { [sunnahField]: !sunnah } as Partial<DailyPrayerLog>);
  };
  const toggleWitr = () => {
    if (!showWitr || status === "excused") return;
    onPatch(prayer, { witr_done: !witr });
  };

  /* ── chip model ──────────────────────────────────────────────────────── */
  const jamatPressed = status === "ontime" && jamat;
  const ontimeSoloPressed =
    (status === "ontime" && (!values.hasJamatChip || !jamat)) ||
    status === "late";
  const qazaPressed = status === "qaza";
  const excusedPressed = !values.hasJamatChip && status === "excused";

  const jamatTotalPts = values.fard.ontime + values.jamatBonus;
  const fardOptions: FardChipOption[] = values.hasJamatChip
    ? [
        {
          key: "jamat",
          label: bn.chip.jamatOption(jamatTotalPts),
          shortLabel: bn.chip.jamatShort,
          pts: jamatTotalPts,
          pressed: jamatPressed,
          tone: "brand",
          onToggle: () => setMode(jamatPressed ? "pending" : "ontime", !jamatPressed),
        },
        {
          key: "ontime",
          label: bn.chip.ontimeOption(values.fard.ontime),
          shortLabel: bn.chip.ontimeShort,
          pts: values.fard.ontime,
          pressed: ontimeSoloPressed,
          tone: "brand",
          onToggle: () => setMode(ontimeSoloPressed ? "pending" : "ontime", false),
        },
        ...(qazaEnabled
          ? [
              {
                key: "qaza",
                label: bn.chip.qazaOption(values.fard.qaza),
                shortLabel: bn.chip.qazaShort,
                pts: values.fard.qaza,
                pressed: qazaPressed,
                tone: "kaza" as const,
                onToggle: () => setMode(qazaPressed ? "pending" : "qaza", false),
              },
            ]
          : []),
      ]
    : [
        {
          key: "ontime",
          label: bn.chip.ontimeOption(values.fard.ontime),
          shortLabel: bn.chip.ontimeShort,
          pts: values.fard.ontime,
          pressed: ontimeSoloPressed,
          tone: "brand",
          onToggle: () => setMode(ontimeSoloPressed ? "pending" : "ontime", false),
        },
        ...(qazaEnabled
          ? [
              {
                key: "qaza",
                label: bn.chip.qazaOption(values.fard.qaza),
                shortLabel: bn.chip.qazaShort,
                pts: values.fard.qaza,
                pressed: qazaPressed,
                tone: "kaza" as const,
                onToggle: () => setMode(qazaPressed ? "pending" : "qaza", false),
              },
            ]
          : []),
        {
          key: "excused",
          label: bn.chip.excusedOption(values.fard.excused),
          shortLabel: bn.chip.excusedShort,
          pts: values.fard.excused,
          pressed: excusedPressed,
          tone: "brand",
          onToggle: () => setMode(excusedPressed ? "pending" : "excused", false),
        },
      ];

  const gridStyle = { "--cols": fardOptions.length } as CSSProperties;
  const secondaryStripStyle = { "--cols": showWitr ? 2 : 1 } as CSSProperties;

  /* ── header ──────────────────────────────────────────────────────────── */
  const dotTone = visual === "done-full" && status === "qaza" ? "kaza" : "brand";
  const headInner = (
    <>
      <StatusDot kind={DOT_BY_VISUAL[visual]} tone={dotTone} />
      <span style={{ flex: "1 1 auto", minWidth: 0 }}>
        <span className="rf-row-title">{waqtName}</span>
        <span className="rf-row-caption">{caption}</span>
      </span>
      {srState ? <span className="sr-only">{srState}</span> : null}
      {showPoints ? (
        <span className="rf-row-points">
          {num(points)}/{num(values.max)}
        </span>
      ) : null}
      {interactive ? <ChevronDownIcon className="rf-chevron" size={22} /> : null}
    </>
  );

  /* ── sealed static marks ─────────────────────────────────────────────── */
  const fardPoints =
    status === "pending"
      ? values.fard.ontime
      : jamatPressed
        ? jamatTotalPts
        : values.fard[status];
  const sealedFardLabel = jamatPressed
    ? bn.chip.jamatShort
    : status === "pending"
      ? bn.chip.fardShort
      : bn.status[status];
  const marks = [
    { label: sealedFardLabel, done: status !== "pending", pts: fardPoints },
    ...(status !== "excused"
      ? [{ label: bn.chip.sunnahShort, done: sunnah, pts: values.sunnah }]
      : []),
    ...(showWitr && status !== "excused"
      ? [{ label: bn.chip.witrShort, done: witr, pts: values.witr }]
      : []),
  ];

  return (
    <li
      className="rf-row"
      id={`waqt-row-${prayer}`}
      data-prayer={prayer}
      data-visual={visual}
      data-status={status}
      data-open={open}
      data-sealed={sealed || undefined}
    >
      {interactive ? (
        <button
          type="button"
          className="rf-row-head"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => onExpandedChange(prayer, !open)}
        >
          {headInner}
        </button>
      ) : (
        <div className="rf-row-head" data-static="">
          {headInner}
        </div>
      )}

      {sealed && visual !== "future" ? (
        <ul className="rf-static-marks">
          {marks.map((m) => (
            <li key={m.label} data-done={m.done}>
              {m.done ? <CheckIcon size={16} /> : <span className="rf-static-dash" aria-hidden="true" />}
              <span aria-hidden="true">{m.label}</span>
              <span className="sr-only">
                {m.done ? bn.chip.aria(m.label, m.pts, true) : bnP2.row.notDone(m.label)}
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {interactive ? (
        <div id={bodyId} className="rf-collapse" data-open={open} inert={!open}>
          <div className="rf-collapse-inner">
            <div className="rf-row-body">
              <div
                className="rf-chip-grid"
                style={gridStyle}
                role="group"
                aria-label={`${waqtName} · ${bnP2.row.fardGroup}`}
              >
                {fardOptions.map((opt, idx) => (
                  <TodayChip
                    key={opt.key}
                    firstChip={idx === 0}
                    label={opt.label}
                    shortLabel={opt.shortLabel}
                    ariaLabel={bn.chip.aria(opt.shortLabel, opt.pts, opt.pressed)}
                    floatLabel={bn.now.gain(opt.pts)}
                    pressed={opt.pressed}
                    tone={opt.tone}
                    onToggle={opt.onToggle}
                  />
                ))}
              </div>

              <div
                className="rf-strip"
                style={secondaryStripStyle}
                role="group"
                aria-label={`${waqtName} · ${bnP2.row.statusGroup}`}
              >
                <TodayChip
                  variant="quiet"
                  label={bn.chip.sunnah(values.sunnah)}
                  shortLabel={bn.chip.sunnahShort}
                  ariaLabel={bn.chip.aria(bn.chip.sunnahShort, values.sunnah, sunnah)}
                  floatLabel={bn.now.gain(values.sunnah)}
                  pressed={sunnah}
                  disabled={status === "pending" || status === "excused"}
                  onToggle={toggleSunnah}
                />
                {showWitr ? (
                  <TodayChip
                    variant="quiet"
                    label={bn.chip.witr(values.witr)}
                    shortLabel={bn.chip.witrShort}
                    ariaLabel={bn.chip.aria(bn.chip.witrShort, values.witr, witr)}
                    floatLabel={bn.now.gain(values.witr)}
                    pressed={witr}
                    disabled={status === "excused"}
                    onToggle={toggleWitr}
                  />
                ) : null}
              </div>

              {logState === "none" ? (
                <button
                  type="button"
                  className="rf-btn rf-btn-tonal"
                  style={{ width: "100%" }}
                  onClick={() => {
                    haptic(20);
                    onQuickLog(prayer);
                  }}
                >
                  {values.hasJamatChip ? bn.now.quickLog.withJamat : bn.now.quickLog.onTime}
                  <span className="rf-btn-gain rf-gain-tonal">{bn.now.gain(values.max)}</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </li>
  );
}

/** Memoised so toggling one chip does not re-render the other four rows. Keep parent callbacks stable. */
export const WaqtRow = memo(WaqtRowImpl);
