/**
 * progressBn.ts — the `bn` copy dictionary for the Progress screen (অগ্রগতি).
 *
 * Source of truth: PROGRESS_SPEC.md §6. Every string on the screen comes from here.
 * All copy is gender-neutral ("আপনি"), calm, and free of scolding or streak-loss wording.
 * Numbers always go through `toBanglaNumber`. Runtime values are function arguments.
 *
 * One intentional refinement of §6: ordinals use proper Bangla forms for 1–10
 * (১ম, ২য়, ৩য়, ৪র্থ, ৫ম, ৬ষ্ঠ, ৭ম, ৮ম, ৯ম, ১০ম) and "তম" from 11 up, so the first
 * campaign days do not read "১তম দিন".
 */
import { formatBanglaMonthYear, toBanglaNumber as n } from "@/lib/scoring";
import { MAX_DAILY_POINTS, type PrayerName, type PrayerStatus } from "@/types/amal";
import type { BeadState, InsightId, Milestone } from "@/lib/progressHelpers";

/* ───────────────────────────── Calendar words ───────────────────────────── */

const MONTHS_FULL = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
] as const;

const MONTHS_SHORT = [
  "জানু", "ফেব্রু", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টে", "অক্টো", "নভে", "ডিসে",
] as const;

/** Monday first, as in the Today week strip. */
const WEEKDAYS_SHORT_MON = ["সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি", "রবি"] as const;

const WEEKDAYS_FULL_SUN = [
  "রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার",
] as const;

const ORDINAL_1_TO_10 = [
  "১ম", "২য়", "৩য়", "৪র্থ", "৫ম", "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম",
] as const;

function parts(dateStr: string): { y: number; m: number; d: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split("-").map(Number);
  return { y, m, d };
}

function dayMonth(dateStr: string): string {
  const p = parts(dateStr);
  return p ? `${n(p.d)} ${MONTHS_FULL[p.m - 1] ?? ""}` : "";
}

export const fmt = {
  num: (value: number | string) => n(value),
  ordinal: (value: number) =>
    value >= 1 && value <= 10 ? ORDINAL_1_TO_10[value - 1] : `${n(value)}তম`,
  /** "৫ ডিসেম্বর" */
  dayMonth,
  /** "শনিবার" */
  weekday: (dateStr: string) => {
    const p = parts(dateStr);
    return p ? WEEKDAYS_FULL_SUN[new Date(Date.UTC(p.y, p.m - 1, p.d, 12)).getUTCDay()] : "";
  },
  /** "ডিসেম্বর ২০২৬" from "2026-12" */
  monthYear: (monthStr: string) => formatBanglaMonthYear(monthStr),
  monthShort: (monthIndexZero: number) => MONTHS_SHORT[monthIndexZero] ?? "",
  /** "৫ ডিসেম্বর, ২২ পয়েন্ট" — heatmap cell aria-label */
  cellLabel: (dateStr: string, points: number) =>
    `${dayMonth(dateStr)}, ${n(points)} পয়েন্ট`,
} as const;

export const prayerBn: Record<PrayerName, string> = {
  fajr: "ফজর",
  dhuhr: "যোহর",
  asr: "আসর",
  maghrib: "মাগরিব",
  isha: "এশা",
};

const BEAD_LEGEND = {
  full: "জামাতে আদায় (সময়মতো জামাতসহ; বোনদের ক্ষেত্রে সুন্নতসহ সময়মতো)",
  fard: "সময়মতো (ওয়াক্তের মধ্যে আদায়)",
  qaza: "কাজা (পয়েন্ট যুক্ত, স্ট্রিকে গণনা হয় না)",
  excused: "ওজর (বোনদের জন্য · স্ট্রিক অটুট থাকে)",
  none: "লেখা হয়নি",
  future: "আসছে, অথবা যুক্ত হওয়ার আগের দিন",
  "today-open": "আজকের ফজর, এখনও লেখা হয়নি",
} as const satisfies Record<BeadState, string>;

/** Short result words used in the bead popover. */
const BEAD_RESULT = {
  full: "জামাতে আদায়",
  fard: "ওয়াক্তের মধ্যে আদায়",
  qaza: "কাজা",
  excused: "ওজর",
  none: "লেখা হয়নি",
} as const;

/* ───────────────────────────── Dictionary ───────────────────────────── */

export const bn = {
  /* Header and segments */
  page: { title: "মুহাসাবা" },
  segments: {
    mobile: { overview: "সারসংক্ষেপ", analysis: "ক্যালেন্ডার", community: "লিডারবোর্ড" },
    desktop: { mine: "আমার হিসাব", community: "লিডারবোর্ড" },
  },
  monthNav: { prev: "আগের মাস", next: "পরের মাস", refresh: "রিফ্রেশ করুন" },
  weekdaysShortMon: WEEKDAYS_SHORT_MON,
  monthsFull: MONTHS_FULL,
  monthsShort: MONTHS_SHORT,

  /* Hero */
  hero: {
    chipRolling: "শেষ ৩০ দিন",
    chipCampaign: (name: string, day: number) => `${name} · ${fmt.ordinal(day)} দিন`,
    chipEnded: "ক্যাম্পেইন শেষ",
    streakLabel: "দিন টানা ফজর",
    streakSub: (best: number, inWindow: number) =>
      `সর্বোচ্চ ${n(best)} দিন · শেষ ৩০ দিনে ${n(inWindow)} দিন সময়মতো ফজর`,
    streakSubCampaign: (best: number, inCampaign: number) =>
      `সর্বোচ্চ ${n(best)} দিন · ক্যাম্পেইনে ${n(inCampaign)} দিন সময়মতো ফজর`,
    campaignEndedLine: (done: number, total: number) =>
      `ক্যাম্পেইনে সময়মতো ফজর: ${n(done)}/${n(total)} দিন`,
    miniLegend: {
      full: "জামাতে আদায়",
      fard: "সময়মতো আদায়",
      qaza: "কাজা আদায়",
      open: "বাকি",
    },
    nextMilestone: (next: number, remaining: number) =>
      `পরের মাইলফলক: ${n(next)} দিন ফজর · আর ${n(remaining)} দিন`,
    allMilestonesDone: "সব মাইলফলক অর্জিত, আলহামদুলিল্লাহ",
    newMemberTitle: "আজ থেকে শুরু করুন",
    newMemberButton: "আজকের আমলে যান",
    malaLabel: (inWindow: number, streak: number) =>
      `ফজর-মালা: শেষ ৩০ দিনের মধ্যে ${n(inWindow)} দিন ফজর আদায়, টানা ${n(streak)} দিন`,
    malaLabelCampaign: (inWindow: number, streak: number) =>
      `ফজর-মালা: ক্যাম্পেইনের মধ্যে ${n(inWindow)} দিন ফজর আদায়, টানা ${n(streak)} দিন`,
    legendButton: "চিহ্নগুলো দেখুন",
  },

  /* Bead legend sheet and popover */
  beads: {
    sheetTitle: "ফজর-মালার চিহ্ন",
    legend: BEAD_LEGEND,
    legendOrder: ["full", "fard", "qaza", "excused", "none", "future", "today-open"] as const,
    /** Short result words used in the popover. */
    result: BEAD_RESULT,
    /** "২ ডিসেম্বর · জামাতসহ পূর্ণ · ২০/২০" */
    popover: (dateStr: string, state: BeadState, points: number | null) => {
      const date = fmt.dayMonth(dateStr);
      if (state === "future" || state === "today-open") {
        return `${date} · ${BEAD_LEGEND[state]}`;
      }
      return `${date} · ${BEAD_RESULT[state]} · ${n(points ?? 0)}/${n(20)}`;
    },
    beadLabel: (dateStr: string, state: BeadState) =>
      `${fmt.dayMonth(dateStr)}: ${BEAD_LEGEND[state]}`,
  },

  /* Milestone banner */
  milestones: {
    dismiss: "বন্ধ করুন",
    text: {
      3: "মাশাআল্লাহ! টানা ৩ দিন ফজর। শুরুটা সুন্দর হয়েছে।",
      7: "মাশাআল্লাহ! টানা ৭ দিন ফজর। আল্লাহ আপনাকে অবিচল রাখুন।",
      14: "আলহামদুলিল্লাহ! টানা ১৪ দিন ফজর। ধারাবাহিকতাই আসল শক্তি।",
      40: "আলহামদুলিল্লাহ! ৪০ দিন ফজর পূর্ণ। আল্লাহ কবুল করুন।",
    } satisfies Record<Milestone, string>,
  },

  /* Insights */
  insights: {
    lampLabel: "আজকের কথা",
    text: (id: InsightId, opts: { count?: number; waqt?: PrayerName } = {}): string => {
      const count = n(opts.count ?? 0);
      const waqt = opts.waqt ? prayerBn[opts.waqt] : "";
      switch (id) {
        case "comeback":
          return "কয়েক দিন পর ফিরে এসেছেন। আবার শুরু করাই আসল।";
        case "streak":
          return `টানা ${count} দিন ফজর আদায় হয়েছে, মাশাআল্লাহ।`;
        case "jamat-up":
          return `ফজরের জামাত গত মাসের চেয়ে ${count} বার বেশি হয়েছে।`;
        case "weakest-waqt":
          return `গত ৩০ দিনে ${waqt} সবচেয়ে বেশি বাদ পড়েছে (${count} বার)।`;
        case "quran-week":
          return `এই সপ্তাহে ${count} দিন কুরআন তিলাওয়াত হয়েছে।`;
        case "steady":
          return "প্রতিদিনের ছোট হিসাবই বড় অভ্যাস গড়ে।";
        case "start":
          return "আজ থেকে শুরু করুন। একটি ওয়াক্ত দিয়েই যাত্রা শুরু।";
      }
    },
    actionReminders: (waqt: PrayerName) => `${prayerBn[waqt]}-এর রিমাইন্ডার চালু করুন`,
    actionToday: "আজকের আমলে যান",
    expand: "আরও দেখুন",
    collapse: "কম দেখুন",
  },

  /* Month ledger */
  ledger: {
    title: "মাসিক সারসংক্ষেপ",
    labels: {
      average: "মাসিক গড়",
      loggedDays: "হিসাব রাখা দিন",
      totalPoints: "মাসিক মোট পয়েন্ট",
      qazaExcused: "কাজা ও ওজর",
    },
    average: (x: string) => `${x}/${n(MAX_DAILY_POINTS)}`,
    averageCaption: (percent: number) => `${n(percent)}% দৈনিক স্কোর`,
    loggedDays: (count: number) => `${n(count)} দিন`,
    loggedDaysCaption: (full: number) => `পূর্ণ ৫ ওয়াক্ত: ${n(full)} দিন`,
    totalPointsCaption: `প্রতিদিন সর্বোচ্চ ${n(MAX_DAILY_POINTS)}`,
    qaza: (count: number) => `${n(count)} ওয়াক্ত`,
    qazaCaption: (excused: number) => `ওজর: ${n(excused)} ওয়াক্ত`,
    emptyCaption: "এই মাসে কোনো হিসাব নেই",
    emptyValue: "—",
    sheetTitle: (monthStr: string) => `কাজা ও ওজরের তালিকা (${fmt.monthYear(monthStr)})`,
    sheetEmpty: "এই মাসে কাজা বা ওজরের কোনো হিসাব নেই।",
    sheetClose: "বন্ধ করুন",
    openSheetHint: "তালিকা দেখুন",
    status: { qaza: "কাজা", excused: "ওজর" },
  },

  /* Weekly chart */
  chart: {
    title: "দৈনিক পয়েন্টের ধারা",
    toggle: { week: "৭ দিন", month: "পুরো মাস" },
    sentenceWeek: (fajr: number, full: number, avg: string) =>
      `গত ৭ দিনে ${n(fajr)} দিন ফজর, ${n(full)} দিন পূর্ণ ৫ ওয়াক্ত। গড় ${avg}/${n(MAX_DAILY_POINTS)}।`,
    sentenceMonth: (fajr: number, full: number, avg: string) =>
      `এই মাসে ${n(fajr)} দিন ফজর, ${n(full)} দিন পূর্ণ ৫ ওয়াক্ত। গড় ${avg}/${n(MAX_DAILY_POINTS)}।`,
    detail: (dateStr: string, total: number, fajr: number, four: number, extra: number) =>
      `${fmt.dayMonth(dateStr)} · ${n(total)}/${n(MAX_DAILY_POINTS)} · ফজর ${n(fajr)} · চার ওয়াক্ত ${n(four)} · অন্যান্য ${n(extra)}`,
    legend: { fajr: "ফজর", four: "চার ওয়াক্ত", extra: "অন্যান্য" },
    empty: "এই সময়ে এখনও কোনো হিসাব নেই।",
  },

  /* Heatmap, day sheet, breakdowns */
  heatmap: {
    title: "ক্যালেন্ডার",
    toggle: { month: "মাস", year: "বছর" },
    legendLow: "কম",
    legendHigh: "বেশি",
    bestDay: (dateStr: string, points: number) =>
      `সেরা দিন: ${fmt.dayMonth(dateStr)} · ${n(points)}/${n(MAX_DAILY_POINTS)}`,
    yearLine: (year: number, logged: number, fajr: number) =>
      `${n(year)} সালে ${n(logged)} দিন হিসাব, ${n(fajr)} দিন ফজর`,
    monthButton: (monthIndexZero: number, loggedDays: number) =>
      `${MONTHS_FULL[monthIndexZero]}: ${n(loggedDays)} দিন হিসাব`,
    dayStatus: {
      excused: "ওজর",
      qaza: "কাজা",
      jamat: "জামাতে",
      solo: "সময়মতো",
      pending: "বাকি",
    } satisfies Record<string, string>,
    dayExtras: { quran: "কুরআন", hadith: "হাদীস", nafl: "নফল" },
    noteChip: "নোট আছে",
    footerToday: "আজকের আমলে যান",
    footerEditDay: "এই দিনের আমল আপডেট করুন",
    footerSealed: "এই দিনের আমল আপডেট করুন",
    waqtTitle: "ওয়াক্ত অনুযায়ী",
    waqtRow: (percent: number, jamatPercent: number, qaza: number) =>
      `${n(percent)}% · জামাতে ${n(jamatPercent)}%${qaza > 0 ? ` · কাজা ${n(qaza)}` : ""}`,
    weakestChip: "সবচেয়ে কম",
    categoryTitle: "পয়েন্টের ভাগ",
    categoryLabels: {
      fajr: "ফজর",
      four: "যোহর, আসর, মাগরিব, এশা",
      extra: "কুরআন, হাদীস ও নফল",
    },
    categoryTotal: (earned: number, possible: number, percent: number) =>
      `মোট ${n(earned)}/${n(possible)} পয়েন্ট (${n(percent)}%)`,
    emptyMonth: "এই মাসে কোনো হিসাব নেই।",
  },

  /* Report and community */
  report: {
    title: "সাপ্তাহিক রিপোর্ট",
    caption: "গত ৭ দিনের নামাজ ও আমলের সারসংক্ষেপ, A4 PDF হিসেবে",
    download: "PDF ডাউনলোড",
    share: "শেয়ার",
    generating: "রিপোর্ট তৈরি হচ্ছে...",
    success: "রিপোর্ট ডাউনলোড হয়েছে",
    error: "রিপোর্ট তৈরি করা যায়নি।",
    retry: "আবার চেষ্টা করুন",
    noLogs: "এই সপ্তাহে এখনও কোনো হিসাব নেই।",
    offline: "রিপোর্ট বানাতে ইন্টারনেট সংযোগ লাগবে।",
  },
  community: {
    title: "রিজালুল-ফজর লিডারবোর্ড",
    header: "একসাথে এগিয়ে চলা। গোপনীয়তা রক্ষায় অন্য সবার নাম গোপন রাখা হয়েছে।",
    todayCount: (count: number) => `আজ ${n(count)} জন ফজরে হিসাব রেখেছেন`,
    weekTotal: (count: number) => `এই সপ্তাহে সম্মিলিত ফজর: ${n(count)}`,
    ownRow: "আপনি",
    ownPosition: (rank: number) => `আপনার অবস্থান: ${n(rank)}তম`,
    viewFull: "সম্পূর্ণ লিডারবোর্ড দেখুন",
    empty: "এখনও কোনো তথ্য নেই।",
  },

  /* States and errors */
  states: {
    loadFailed: "তথ্য লোড করা যায়নি।",
    retry: "আবার চেষ্টা করুন",
    stale: "পুরোনো তথ্য",
    offline: "অফলাইন · সর্বশেষ সংরক্ষিত তথ্য",
    yearOffline: "এই বছরের তথ্য অফলাইনে নেই।",
  },
} as const;

/** Status word → waqt status helper used by day sheet and lists. */
export function prayerStatusWord(status: PrayerStatus, jamat: boolean): string {
  const w = bn.heatmap.dayStatus;
  if (status === "excused") return w.excused;
  if (status === "qaza") return w.qaza;
  if (status === "pending") return w.pending;
  return jamat ? w.jamat : w.solo;
}

export type ProgressBn = typeof bn;
