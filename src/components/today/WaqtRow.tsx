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

const STRIP_STATUSES = ["late", "qaza", "excused"] as const;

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
  const setStatus = (next: PrayerStatus) => {
    // Jamat is only scored on an on-time fard (scoring.ts clears it otherwise),
    // so leaving "ontime" also clears the stored flag to keep the log honest.
    const patch: Record<string, unknown> = { [statusField]: next };
    if (next !== "ontime") patch[jamatField] = false;
    onPatch(prayer, patch as Partial<DailyPrayerLog>);
  };
  const toggleSunnah = () =>
    onPatch(prayer, { [sunnahField]: !sunnah } as Partial<DailyPrayerLog>);
  const toggleJamat = () =>
    onPatch(prayer, { [jamatField]: !jamat } as Partial<DailyPrayerLog>);

  /* ── chip model ──────────────────────────────────────────────────────── */
  const fardPressed = status !== "pending";
  const fardPoints = status === "pending" ? values.fard.ontime : values.fard[status];
  const fardIsOnTime = status === "pending" || status === "ontime";
  const fardLabel = fardIsOnTime
    ? bn.chip.fard(fardPoints)
    : bn.chip.fardStatus(status, fardPoints);
  const fardShort = fardIsOnTime ? bn.chip.fardShort : bn.status[status];

  const jamatPressed = status === "ontime" && jamat;
  const chipCount = values.hasJamatChip ? 3 : 2;
  const gridStyle = { "--cols": chipCount } as CSSProperties;

  const stripStatuses = STRIP_STATUSES.filter((s) => qazaEnabled || s !== "qaza");
  const stripStyle = { "--cols": stripStatuses.length } as CSSProperties;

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
  const marks = [
    { label: bn.chip.fardShort, done: status !== "pending", pts: fardPoints },
    { label: bn.chip.sunnahShort, done: sunnah, pts: values.sunnah },
    ...(values.hasJamatChip
      ? [{ label: bn.chip.jamatShort, done: jamatPressed, pts: values.jamatBonus }]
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
              <div className="rf-chip-grid" style={gridStyle} role="group" aria-label={waqtName}>
                <TodayChip
                  firstChip
                  label={fardLabel}
                  shortLabel={fardShort}
                  ariaLabel={bn.chip.aria(fardShort, fardPoints, fardPressed)}
                  floatLabel={bn.now.gain(fardPoints)}
                  pressed={fardPressed}
                  tone={status === "qaza" ? "kaza" : "brand"}
                  onToggle={() => setStatus(fardPressed ? "pending" : "ontime")}
                />
                <TodayChip
                  label={bn.chip.sunnah(values.sunnah)}
                  shortLabel={bn.chip.sunnahShort}
                  ariaLabel={bn.chip.aria(bn.chip.sunnahShort, values.sunnah, sunnah)}
                  floatLabel={bn.now.gain(values.sunnah)}
                  pressed={sunnah}
                  onToggle={toggleSunnah}
                />
                {values.hasJamatChip ? (
                  <TodayChip
                    label={bn.chip.jamat(values.jamatBonus)}
                    shortLabel={bn.chip.jamatShort}
                    ariaLabel={bn.chip.aria(bn.chip.jamatShort, values.jamatBonus, jamatPressed)}
                    floatLabel={bn.now.gain(values.jamatBonus)}
                    pressed={jamatPressed}
                    // Jamat only scores on an on-time fard, so it waits for that tick.
                    disabled={status !== "ontime"}
                    onToggle={toggleJamat}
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

              {stripStatuses.length > 0 ? (
                <div
                  className="rf-strip"
                  style={stripStyle}
                  role="group"
                  aria-label={`${waqtName} · ${bnP2.row.statusGroup}`}
                >
                  {stripStatuses.map((s) => {
                    const pts = values.fard[s];
                    const pressed = status === s;
                    // On a past, unlogged waqt the qaza option reads "কাজা পড়েছি" (spec 5.4).
                    const kazaPrompt = s === "qaza" && timing === "past" && status === "pending";
                    const label = kazaPrompt ? bn.row.kazaOption : bn.chip.fardStatus(s, pts);
                    const short = kazaPrompt ? bn.row.kazaOption : bn.status[s];
                    return (
                      <TodayChip
                        key={s}
                        variant="quiet"
                        tone={s === "qaza" ? "kaza" : "brand"}
                        label={label}
                        shortLabel={short}
                        ariaLabel={bn.chip.aria(short, pts, pressed)}
                        floatLabel={bn.now.gain(pts)}
                        pressed={pressed}
                        onToggle={() => setStatus(pressed ? "pending" : s)}
                      />
                    );
                  })}
                </div>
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
