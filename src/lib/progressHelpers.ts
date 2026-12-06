/**
 * progressHelpers.ts — pure functions for the Progress screen (অগ্রগতি).
 *
 * Rules of this module:
 *  - No React, no I/O, no clock reads. "Today" is always passed in as an Amal-day
 *    string (YYYY-MM-DD, Jashore time) from the existing Fajr-to-Fajr helper.
 *  - Only `import type` from the app, so the Node test runner can load this file
 *    without the "@/…" path alias.
 *  - Scoring, streaks and the leaderboard are NOT reimplemented: callers pass in
 *    the existing outputs (streak, Fajr points, month selectors).
 */
import type { Gender, PrayerName, PrayerStatus } from "@/types/amal";

/* ───────────────────────────── Constants ───────────────────────────── */

export const PRAYER_ORDER: readonly PrayerName[] = [
  "fajr",
  "dhuhr",
  "asr",
  "maghrib",
  "isha",
];

export const MILESTONES = [3, 7, 14, 40] as const;
export type Milestone = (typeof MILESTONES)[number];

export const MALA_ROLLING_DAYS = 30;
export const MALA_MAX_DAYS = 40;
export const MALA_PER_ROW = 10;
/** Days after a campaign's end date during which the hero still shows it. */
export const CAMPAIGN_AFTERGLOW_DAYS = 7;
/** Nothing negative is shown to a member in their first 7 days. */
export const NEGATIVE_INSIGHT_GRACE_DAYS = 7;

const OPEN_PHASES: ReadonlySet<string> = new Set(["fajr", "duha"]);

/* ───────────────────────────── Date utilities ───────────────────────────── */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDateString(value: unknown): value is string {
  return typeof value === "string" && DATE_RE.test(value);
}

function toUtcNoon(dateStr: string): Date {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function fromUtc(dt: Date): string {
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export function addDays(dateStr: string, delta: number): string {
  const dt = toUtcNoon(dateStr);
  dt.setUTCDate(dt.getUTCDate() + delta);
  return fromUtc(dt);
}

/** Whole days from `b` to `a` (a − b). */
export function diffDays(a: string, b: string): number {
  return Math.round((toUtcNoon(a).getTime() - toUtcNoon(b).getTime()) / 86_400_000);
}

export function eachDay(startDate: string, count: number): string[] {
  return Array.from({ length: Math.max(0, count) }, (_, i) => addDays(startDate, i));
}

/* ───────────────────────────── Fajr bead state ───────────────────────────── */

export type BeadState =
  | "none"
  | "fard"
  | "full"
  | "qaza"
  | "excused"
  | "today-open"
  | "future";

export interface FajrBeadDay {
  date: string;
  /** `null`/`undefined` = no log row for that day. */
  status?: PrayerStatus | null;
  sunnah?: boolean;
  jamat?: boolean;
}

export interface BeadContext {
  /** Today's Amal day (Fajr-to-Fajr), YYYY-MM-DD. */
  todayStr: string;
  /** Join date, or first-log date when the join date is unavailable. */
  joinDate?: string | null;
  /** Current Today-screen phase. Only "fajr" and "duha" keep today's bead open. */
  phase?: string | null;
  /** Women earn the full on-time Fard points without jamat (see scoring.ts). */
  gender?: Gender;
}

/**
 * Maps one day's Fajr to a bead state.
 *
 * Precedence: a day after today is `future`; then logged results win
 * (`excused` > `qaza` > `full`/`fard`); then an unlogged day before the join date is
 * `future` (never "missed"); then today is `today-open` while the fajr/duha phase is
 * current, otherwise `none`.
 *
 * `full` = on-time Fard + Sunnah + Jamat (20/20). For women Jamat is not required,
 * matching `calculateWaqtPoints`. A late Fajr is a logged Fard → `fard`, never `full`.
 */
export function getFajrBeadState(day: FajrBeadDay, ctx: BeadContext): BeadState {
  if (day.date > ctx.todayStr) return "future";

  const status: PrayerStatus = day.status ?? "pending";
  if (status === "excused") return "excused";
  if (status === "qaza") return "qaza";
  if (status === "ontime" || status === "late") {
    const jamatOk = Boolean(day.jamat) || ctx.gender === "female";
    return status === "ontime" && Boolean(day.sunnah) && jamatOk ? "full" : "fard";
  }

  // Nothing logged for Fajr from here on.
  if (ctx.joinDate && day.date < ctx.joinDate) return "future";
  if (day.date === ctx.todayStr) {
    return OPEN_PHASES.has(ctx.phase ?? "") ? "today-open" : "none";
  }
  return "none";
}

/** True for states that count as "Fajr done" (same notion as isPrayerDone / streaks). */
export function isFajrDoneState(state: BeadState): boolean {
  return (
    state === "fard" || state === "full" || state === "qaza" || state === "excused"
  );
}

/* ───────────────────────────── Mala window ───────────────────────────── */

export type MalaWindowMode = "rolling" | "campaign" | "campaign-ended";

export interface CampaignWindowInput {
  campaignTitle: string;
  campaignDays: number;
  /** YYYY-MM-DD or null when no campaign is configured. */
  startDate: string | null;
}

export interface MalaWindowDay {
  date: string;
  isFuture: boolean;
  isBeforeJoin: boolean;
}

export interface MalaWindowCampaign {
  title: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  /** 1-based day of the campaign "today" falls on (clamped to totalDays once ended). */
  dayNumber: number;
  /** 0 while active; 1…7 during the afterglow. */
  daysSinceEnd: number;
}

export interface MalaWindow {
  mode: MalaWindowMode;
  dates: string[];
  days: MalaWindowDay[];
  campaign: MalaWindowCampaign | null;
}

export interface MalaWindowInput {
  todayStr: string;
  campaign?: CampaignWindowInput | null;
  joinDate?: string | null;
  rollingDays?: number;
}

function capCampaignDates(all: string[], todayIdx: number): string[] {
  if (all.length <= MALA_MAX_DAYS) return all;
  // Keep today inside the 40-day slice; before today reaches day 40 show the first 40.
  const endExclusive = Math.min(all.length, Math.max(MALA_MAX_DAYS, todayIdx + 1));
  return all.slice(endExclusive - MALA_MAX_DAYS, endExclusive);
}

/**
 * Which days the mala shows.
 *  - Active campaign (start ≤ today ≤ end): the campaign's days (≤ 40 beads); days after
 *    today are `future`.
 *  - Ended campaign, 1…7 days after its end date: the campaign's days, mode
 *    "campaign-ended".
 *  - Otherwise (no campaign, not started yet, or 8+ days after the end): the last 30 days.
 */
export function getMalaWindow(input: MalaWindowInput): MalaWindow {
  const { todayStr, campaign, joinDate } = input;
  const rollingDays = input.rollingDays ?? MALA_ROLLING_DAYS;

  const decorate = (dates: string[]): MalaWindowDay[] =>
    dates.map((date) => ({
      date,
      isFuture: date > todayStr,
      isBeforeJoin: Boolean(joinDate) && date < (joinDate as string),
    }));

  const rolling = (): MalaWindow => {
    const dates = eachDay(addDays(todayStr, -(rollingDays - 1)), rollingDays);
    return { mode: "rolling", dates, days: decorate(dates), campaign: null };
  };

  if (
    !campaign ||
    !isDateString(campaign.startDate) ||
    !Number.isFinite(campaign.campaignDays) ||
    campaign.campaignDays < 1
  ) {
    return rolling();
  }

  const totalDays = Math.floor(campaign.campaignDays);
  const startDate = campaign.startDate;
  const endDate = addDays(startDate, totalDays - 1);

  if (todayStr < startDate) return rolling();

  const allDates = eachDay(startDate, totalDays);

  if (todayStr <= endDate) {
    const todayIdx = diffDays(todayStr, startDate);
    const dates = capCampaignDates(allDates, todayIdx);
    return {
      mode: "campaign",
      dates,
      days: decorate(dates),
      campaign: {
        title: campaign.campaignTitle,
        startDate,
        endDate,
        totalDays,
        dayNumber: todayIdx + 1,
        daysSinceEnd: 0,
      },
    };
  }

  const daysSinceEnd = diffDays(todayStr, endDate);
  if (daysSinceEnd <= CAMPAIGN_AFTERGLOW_DAYS) {
    const dates = capCampaignDates(allDates, allDates.length - 1);
    return {
      mode: "campaign-ended",
      dates,
      days: decorate(dates),
      campaign: {
        title: campaign.campaignTitle,
        startDate,
        endDate,
        totalDays,
        dayNumber: totalDays,
        daysSinceEnd,
      },
    };
  }

  return rolling();
}

export interface MalaDayData {
  date: string;
  status?: PrayerStatus | null;
  sunnah?: boolean;
  jamat?: boolean;
  /** Fajr points for the day from the existing `calculateWaqtPoints("fajr", …)`. */
  points?: number;
}

export interface MalaBead {
  date: string;
  state: BeadState;
  /** 0…20 for logged/none beads; `null` for future and today-open. */
  points: number | null;
}

/** Combines a window with the member's Fajr rows into ordered beads (oldest → newest). */
export function getMalaBeads(
  window: MalaWindow,
  byDate: ReadonlyMap<string, MalaDayData> | Readonly<Record<string, MalaDayData>>,
  ctx: BeadContext
): MalaBead[] {
  const lookup = (date: string): MalaDayData | undefined =>
    byDate instanceof Map ? byDate.get(date) : (byDate as Record<string, MalaDayData>)[date];

  return window.days.map(({ date }) => {
    const row = lookup(date);
    const state = getFajrBeadState(
      { date, status: row?.status ?? null, sunnah: row?.sunnah, jamat: row?.jamat },
      ctx
    );
    const points =
      state === "future" || state === "today-open" ? null : Math.max(0, row?.points ?? 0);
    return { date, state, points };
  });
}

export function summarizeMala(beads: readonly MalaBead[]): { fajrDays: number } {
  return { fajrDays: beads.filter((b) => isFajrDoneState(b.state)).length };
}

/* ───────────────────────────── Mala geometry ───────────────────────────── */

export const MALA_BEAD_R = 12; // 24px bead
export const MALA_PITCH_X = 32; // 24px bead + 8px gap
export const MALA_PITCH_Y = 40; // row pitch
const MALA_X0 = MALA_BEAD_R + 3;
const MALA_Y0 = MALA_BEAD_R;
const TURN_BULGE = 16;

export interface MalaBeadPlacement {
  index: number;
  row: number;
  /** Visual column 0…perRow-1 (left → right). */
  col: number;
  x: number;
  y: number;
}

export interface MalaLayout {
  width: number;
  height: number;
  rows: number;
  perRow: number;
  beads: MalaBeadPlacement[];
  /** One continuous thread through every bead centre, with curved turns. */
  threadPath: string;
}

/** Row 1 runs left→right, row 2 right→left, … so the newest bead ends the string. */
export function getBeadGridPosition(
  index: number,
  perRow = MALA_PER_ROW
): { row: number; col: number } {
  const row = Math.floor(index / perRow);
  const pos = index % perRow;
  return { row, col: row % 2 === 0 ? pos : perRow - 1 - pos };
}

export function getBeadIndexAt(row: number, col: number, perRow = MALA_PER_ROW): number {
  const pos = row % 2 === 0 ? col : perRow - 1 - col;
  return row * perRow + pos;
}

export function getMalaLayout(count: number, perRow = MALA_PER_ROW): MalaLayout {
  const n = Math.max(0, Math.floor(count));
  const rows = Math.max(1, Math.ceil(n / perRow));
  const width = (perRow - 1) * MALA_PITCH_X + MALA_BEAD_R * 2 + 6;
  const height = MALA_BEAD_R * 2 + (rows - 1) * MALA_PITCH_Y;

  const beads: MalaBeadPlacement[] = Array.from({ length: n }, (_, index) => {
    const { row, col } = getBeadGridPosition(index, perRow);
    return {
      index,
      row,
      col,
      x: MALA_X0 + col * MALA_PITCH_X,
      y: MALA_Y0 + row * MALA_PITCH_Y,
    };
  });

  let d = "";
  beads.forEach((b, i) => {
    if (i === 0) {
      d = `M${b.x} ${b.y}`;
      return;
    }
    const prev = beads[i - 1];
    if (prev.row === b.row) {
      d += ` L${b.x} ${b.y}`;
    } else {
      const dir = prev.row % 2 === 0 ? 1 : -1; // bulge outward past the row end
      const cx = prev.x + dir * TURN_BULGE;
      d += ` C${cx} ${prev.y} ${cx} ${b.y} ${b.x} ${b.y}`;
    }
  });

  return { width, height, rows, perRow, beads, threadPath: d };
}

export type BeadNavKey =
  | "ArrowLeft"
  | "ArrowRight"
  | "ArrowUp"
  | "ArrowDown"
  | "Home"
  | "End";

/** Keyboard navigation over the serpentine grid. Returns the new index (or the same one). */
export function moveBeadFocus(
  index: number,
  key: BeadNavKey,
  count: number,
  perRow = MALA_PER_ROW
): number {
  if (count <= 0) return 0;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const { row, col } = getBeadGridPosition(index, perRow);
  let r = row;
  let c = col;
  if (key === "ArrowLeft") c -= 1;
  else if (key === "ArrowRight") c += 1;
  else if (key === "ArrowUp") r -= 1;
  else r += 1;
  if (r < 0 || c < 0 || c > perRow - 1) return index;
  const next = getBeadIndexAt(r, c, perRow);
  return next >= 0 && next < count ? next : index;
}

/* ───────────────────────────── Milestones ───────────────────────────── */

export function getNextMilestone(
  streak: number
): { next: Milestone; remaining: number } | null {
  const next = MILESTONES.find((m) => m > streak);
  return next === undefined ? null : { next, remaining: next - streak };
}

/** Highest reached milestone the member has not dismissed yet. */
export function getUnseenMilestone(
  streak: number,
  seen: readonly number[]
): Milestone | null {
  const reached = MILESTONES.filter((m) => m <= streak && !seen.includes(m));
  return reached.length > 0 ? reached[reached.length - 1] : null;
}

/** Dismissing milestone `m` also retires every smaller one. */
export function milestonesToMarkSeen(m: Milestone): Milestone[] {
  return MILESTONES.filter((x) => x <= m);
}

/* ───────────────────────────── Heatmap ───────────────────────────── */

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4;

/** 0 = no log or 0 pts · 1 = 1–11 · 2 = 12–22 · 3 = 23–33 · 4 = 34–45. */
export function getHeatmapLevel(points: number | null | undefined): HeatmapLevel {
  if (points === null || points === undefined || !Number.isFinite(points)) return 0;
  if (points < 1) return 0;
  if (points <= 11) return 1;
  if (points <= 22) return 2;
  if (points <= 33) return 3;
  return 4;
}

/* ───────────────────────────── Insights ───────────────────────────── */

export type InsightId =
  | "comeback"
  | "streak"
  | "jamat-up"
  | "weakest-waqt"
  | "quran-week"
  | "steady"
  | "start";

export type InsightAction =
  | { type: "reminders"; waqt: PrayerName }
  | { type: "today" };

export interface Insight {
  id: InsightId;
  /** streak length · jamat difference · miss count · Quran days, depending on `id`. */
  count?: number;
  waqt?: PrayerName;
  action?: InsightAction;
}

export interface InsightDay {
  date: string;
  /** `isDayLogged(row)` — any waqt or extra amal entered. */
  logged: boolean;
  statuses: Record<PrayerName, PrayerStatus>;
  quran: boolean;
}

export interface InsightStats {
  todayStr: string;
  /** From the existing streak function. */
  streak: number;
  /** Day rows for the last 30+ days (60 recommended so a comeback gap can be seen). */
  days: readonly InsightDay[];
  jamatThisMonth: number;
  jamatLastMonth: number;
  loggedDaysLastMonth: number;
  /** Join date, or first-log date when unavailable. `null` = unknown → no negative insight. */
  firstActivityDate: string | null;
}

/**
 * Every true insight, in priority order (comeback, streak, jamat-up, weakest-waqt,
 * quran-week, steady, start). The first is the one to show; see `getVisibleInsights`.
 *
 * Notes on the spec's definitions:
 *  - A "miss" is a waqt on a logged day whose status is still `pending`. Today is skipped
 *    because its later waqts have not come yet.
 *  - `weakest-waqt` needs ≥7 logged days in the last 30, a strict unique maximum of ≥3
 *    misses, and is never produced in a member's first 7 days (day 1 = join date).
 *  - `steady` only appears when none of the higher insights does.
 */
export function getInsights(stats: InsightStats): Insight[] {
  const { todayStr } = stats;
  const yesterday = addDays(todayStr, -1);
  const start30 = addDays(todayStr, -29);
  const start7 = addDays(todayStr, -6);

  const byDate = new Map<string, InsightDay>();
  for (const d of stats.days) byDate.set(d.date, d);
  const isLogged = (date: string) => byDate.get(date)?.logged === true;

  let logged30 = 0;
  let quran7 = 0;
  const misses: Record<PrayerName, number> = {
    fajr: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
  };
  for (const day of byDate.values()) {
    if (day.date > todayStr) continue;
    if (day.date >= start30 && day.logged) {
      logged30 += 1;
      if (day.date !== todayStr) {
        for (const p of PRAYER_ORDER) if (day.statuses[p] === "pending") misses[p] += 1;
      }
    }
    if (day.date >= start7 && day.quran) quran7 += 1;
  }

  const out: Insight[] = [];

  // 1 · comeback: the current run of logged days began today/yesterday after ≥3 empty
  // days that themselves follow an earlier logged day.
  const latest = isLogged(todayStr) ? todayStr : isLogged(yesterday) ? yesterday : null;
  if (latest) {
    let runStart = latest;
    while (isLogged(addDays(runStart, -1))) runStart = addDays(runStart, -1);
    if (runStart >= yesterday && byDate.size > 0) {
      const earliest = [...byDate.keys()].sort()[0];
      let gap = 0;
      let cursor = addDays(runStart, -1);
      while (cursor >= earliest && !isLogged(cursor)) {
        gap += 1;
        cursor = addDays(cursor, -1);
      }
      if (gap >= 3 && cursor >= earliest) out.push({ id: "comeback" });
    }
  }

  // 2 · streak
  if (stats.streak >= 3) out.push({ id: "streak", count: stats.streak });

  // 3 · jamat-up
  const jamatDiff = stats.jamatThisMonth - stats.jamatLastMonth;
  if (jamatDiff >= 2 && stats.loggedDaysLastMonth >= 5) {
    out.push({ id: "jamat-up", count: jamatDiff });
  }

  // 4 · weakest-waqt
  const memberDay =
    stats.firstActivityDate && isDateString(stats.firstActivityDate)
      ? diffDays(todayStr, stats.firstActivityDate) + 1
      : null;
  const pastGrace = memberDay !== null && memberDay > NEGATIVE_INSIGHT_GRACE_DAYS;
  if (pastGrace && logged30 >= 7) {
    const max = Math.max(...PRAYER_ORDER.map((p) => misses[p]));
    const leaders = PRAYER_ORDER.filter((p) => misses[p] === max);
    if (max >= 3 && leaders.length === 1) {
      out.push({
        id: "weakest-waqt",
        waqt: leaders[0],
        count: max,
        action: { type: "reminders", waqt: leaders[0] },
      });
    }
  }

  // 5 · quran-week
  if (quran7 >= 3) out.push({ id: "quran-week", count: quran7 });

  // 6 · steady (only when nothing above applies)
  if (logged30 >= 7 && out.length === 0) out.push({ id: "steady" });

  // 7 · start
  if (logged30 < 3) out.push({ id: "start", action: { type: "today" } });

  return out;
}

/**
 * Splits `getInsights` output into what the card shows: the first insight, plus up to two
 * more behind "আরও দেখুন" (never `start`, and never a `start` that is not first).
 */
export function getVisibleInsights(insights: readonly Insight[]): {
  primary: Insight | null;
  extras: Insight[];
} {
  if (insights.length === 0) return { primary: null, extras: [] };
  const [primary, ...rest] = insights;
  return { primary, extras: rest.filter((i) => i.id !== "start").slice(0, 2) };
}

/* ───────────────────────────── Qaza & excused list ───────────────────────────── */

export interface QazaExcusedEntry {
  date: string;
  prayer: PrayerName;
  status: "qaza" | "excused";
}

export interface QazaExcusedSummary {
  entries: QazaExcusedEntry[];
  qazaCount: number;
  excusedCount: number;
}

/**
 * Collects every qaza and excused waqt from `AnalyticsApiResponse.dayDetails`.
 * Sorted newest day first; within a day, Fajr → Isha.
 */
export function collectQazaExcused(
  dayDetails:
    | Readonly<Record<string, { statuses: Partial<Record<PrayerName, PrayerStatus>> }>>
    | null
    | undefined
): QazaExcusedSummary {
  const entries: QazaExcusedEntry[] = [];
  let qazaCount = 0;
  let excusedCount = 0;
  for (const [date, detail] of Object.entries(dayDetails ?? {})) {
    for (const prayer of PRAYER_ORDER) {
      const status = detail.statuses?.[prayer];
      if (status === "qaza") {
        entries.push({ date, prayer, status });
        qazaCount += 1;
      } else if (status === "excused") {
        entries.push({ date, prayer, status });
        excusedCount += 1;
      }
    }
  }
  entries.sort((a, b) =>
    a.date === b.date
      ? PRAYER_ORDER.indexOf(a.prayer) - PRAYER_ORDER.indexOf(b.prayer)
      : a.date < b.date
        ? 1
        : -1
  );
  return { entries, qazaCount, excusedCount };
}
