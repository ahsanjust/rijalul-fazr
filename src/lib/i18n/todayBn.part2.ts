import { toBanglaNumber as num } from "@/lib/scoring";
import type { PhaseKey } from "@/lib/prayerPhase";

/**
 * Part 2 additions to the Bangla dictionary. Kept in a separate file so the
 * Part 1 `bn` object stays untouched; merge into todayBn.ts whenever you like
 * (every key here is a plain string or a function of numbers).
 *
 * Everything in the spec's section 7 catalog stays in `bn`. This file only
 * holds copy the spec leaves implicit: accessibility names, weekday names and
 * the per-phase reader table from section 5.7.
 */

export type ReaderKind = "yasin" | "adhkar" | "waqiah" | "mulk";

export interface ReaderSuggestion {
  kind: ReaderKind;
  title: string;
  caption: string;
}

export const bnP2 = {
  plus: (points: number) => `+${num(points)}`,
  close: "বন্ধ করুন",

  row: {
    /** Accessible name suffix for the sunnah / secondary row. */
    statusGroup: "সুন্নত ও অন্যান্য",
    fardGroup: "নামাজ আদায়ের ধরন",
    notDone: (label: string) => `${label}, সম্পন্ন হয়নি`,
  },

  dateStrip: {
    label: "গত সাত দিন",
    today: "আজ",
    /** Index 0 = Sunday, matching Date#getDay(). */
    weekdayShort: ["র", "সো", "ম", "বু", "বৃ", "শু", "শ"],
    weekdayFull: [
      "রবিবার",
      "সোমবার",
      "মঙ্গলবার",
      "বুধবার",
      "বৃহস্পতিবার",
      "শুক্রবার",
      "শনিবার",
    ],
  },

  /** Spec 5.7 table. Opens existing readers only; no new content. */
  reader: {
    byPhase: {
      fajr: {
        kind: "yasin",
        title: "সূরা ইয়াসিন",
        caption: `ফজরে পড়ার জন্য · ${num(83)} আয়াত`,
      },
      duha: {
        kind: "adhkar",
        title: "সকালের দুআ",
        caption: "সকাল-সন্ধ্যার দুআ · PDF",
      },
      dhuhr: {
        kind: "adhkar",
        title: "সকাল-সন্ধ্যার দুআ",
        caption: "PDF",
      },
      asr: {
        kind: "adhkar",
        title: "সন্ধ্যার দুআ",
        caption: "সকাল-সন্ধ্যার দুআ · PDF",
      },
      maghrib: {
        kind: "waqiah",
        title: "সূরা ওয়াকিয়া",
        caption: `মাগরিবে পড়ার জন্য · ${num(96)} আয়াত`,
      },
      isha: {
        kind: "mulk",
        title: "সূরা মুলক",
        caption: `এশায় পড়ার জন্য · ${num(30)} আয়াত`,
      },
    } satisfies Record<PhaseKey, ReaderSuggestion>,
  },
} as const;
