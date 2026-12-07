import { toBanglaNumber as num } from "@/lib/scoring";
import type { PrayerName, PrayerStatus } from "@/types/amal";
import type { PhaseKey } from "@/lib/prayerPhase";

/**
 * Centralised Bangla copy for the Today screen (spec section 7).
 * Rules: all numbers go through toBanglaNumber, copy is gender-neutral,
 * and every point label is derived by callers from the real scoring engine
 * (see src/lib/todayPoints.ts) rather than typed here.
 */

const GREETING_BASE: Record<PhaseKey, string> = {
  fajr: "আল্লাহ কবুল করুন",
  duha: "সকালটা বরকতময় হোক",
  dhuhr: "আসসালামু আলাইকুম",
  asr: "আসসালামু আলাইকুম",
  maghrib: "দিনের শেষ ভাগ শুরু হয়েছে",
  isha: "দিনের হিসাব মিলিয়ে নিন",
};

const withName = (base: string, firstName?: string) =>
  firstName?.trim() ? `${base}, ${firstName.trim()}` : base;

const pad2 = (n: number) => num(String(n).padStart(2, "0"));

export const bn = {
  lang: "bn",

  waqt: {
    fajr: "ফজর",
    dhuhr: "যোহর",
    asr: "আসর",
    maghrib: "মাগরিব",
    isha: "এশা",
  } satisfies Record<PrayerName, string>,

  status: {
    pending: "বাকি",
    ontime: "সময়মতো",
    late: "সময়মতো",
    qaza: "কাজা",
    excused: "ওজর",
  } satisfies Record<PrayerStatus, string>,

  phaseTitle: {
    fajr: "ফজর",
    duha: "চাশতের সময়",
    dhuhr: "যোহর",
    asr: "আসর",
    maghrib: "মাগরিব",
    isha: "এশা",
  } satisfies Record<PhaseKey, string>,

  greeting: (phase: PhaseKey, firstName?: string) =>
    withName(GREETING_BASE[phase], firstName),

  appBar: {
    pickDate: "তারিখ বদলান",
    help: "নিয়ম দেখুন",
    notifications: "নোটিফিকেশন",
    unread: (n: number) => `${num(n)}টি অপঠিত`,
    offline: "ইন্টারনেট নেই",
  },

  countdown: {
    suffix: "বাকি",
    hm: (hours: number, minutes: number) =>
      minutes > 0 ? `${num(hours)} ঘণ্টা ${num(minutes)} মিনিট` : `${num(hours)} ঘণ্টা`,
    ms: (minutes: number, seconds: number) => `${pad2(minutes)}:${pad2(seconds)}`,
    duhaPrefix: (waqtName: string) => `${waqtName} শুরু হতে`,
  },

  now: {
    chip: "এখন",
    location: "যশোর",
    nextCaption: (waqtName: string, timeBn: string) => `পরবর্তী: ${waqtName} · ${timeBn}`,
    pointsToday: (points: number) => `আজ ${num(points)} পয়েন্ট`,
    waqtsDone: (n: number) => `৫ ওয়াক্তের মধ্যে ${num(n)}টি সম্পন্ন`,
    /** Keyed by whether a jamat option exists, not by gender, so the dictionary stays gender-neutral. */
    quickLog: {
      withJamat: "জামাতে সব সম্পন্ন",
      onTime: "সময়মতো সব সম্পন্ন",
    },
    logSeparately: "আলাদা করে লিখি",
    finishRest: "বাকিটুকু লিখি",
    fullyLogged: (waqtName: string) => `${waqtName} সম্পন্ন, আল্লাহ কবুল করুন`,
    gain: (points: number) => `+${num(points)}`,
    undoToast: (waqtName: string, points: number) =>
      `${waqtName} সম্পন্ন · +${num(points)} পয়েন্ট`,
    undo: "আগের অবস্থায়",
  },

  arc: {
    label: (completed: number, nowName: string) =>
      `৫ ওয়াক্তের মধ্যে ${num(completed)}টি সম্পন্ন, এখন ${nowName}`,
    labelSealed: (completed: number) => `৫ ওয়াক্তের মধ্যে ${num(completed)}টি সম্পন্ন`,
  },

  row: {
    futureCaption: (timeBn: string) => `শুরু হবে ${timeBn}-এ`,
    pastUnlogged: "এখনও লেখা হয়নি",
    pastPartial: "আংশিক",
    kazaOption: "কাজা পড়েছি",
    excusedDayAction: "আজ শরীয়তসম্মত ওজর · সব ওয়াক্তে দিন",
    excusedDayActive: "আজকের ৫ ওয়াক্ত ওজর হিসেবে সংরক্ষিত (স্ট্রিক অটুট থাকবে)",
    excusedDayUndo: "ওজর সরান",
  },

  chip: {
    fard: (points: number) => `ফরজ +${num(points)}`,
    sunnah: (points: number) => `সুন্নত +${num(points)}`,
    witr: (points: number) => `বিতর +${num(points)}`,
    jamat: (points: number) => `জামাত +${num(points)}`,
    jamatOption: (points: number) => `জামাতে +${num(points)}`,
    ontimeOption: (points: number) => `সময়মতো +${num(points)}`,
    qazaOption: (points: number) => `কাজা +${num(points)}`,
    excusedOption: (points: number) => `ওজর +${num(points)}`,
    /** For qaza / excused fard options: "কাজা +৫". */
    fardStatus: (status: Exclude<PrayerStatus, "pending">, points: number) =>
      `${bn.status[status]} +${num(points)}`,
    /** 320px screens drop the points suffix; the points move into aria-label. */
    fardShort: "ফরজ",
    sunnahShort: "সুন্নত",
    witrShort: "বিতর",
    jamatShort: "জামাতে",
    ontimeShort: "সময়মতো",
    qazaShort: "কাজা",
    excusedShort: "ওজর",
    aria: (label: string, points: number, done: boolean) =>
      `${label}, ${num(points)} পয়েন্ট${done ? ", সম্পন্ন" : ""}`,
  },

  sections: {
    fiveWaqt: "পাঁচ ওয়াক্ত",
    forbiddenTimes: "নামাজের নিষিদ্ধ সময়",
    extraAmal: "অন্যান্য আমল",
    myAmal: "আমার আমল",
    desktopHeading: "আজকের আমল",
  },

  forbidden: {
    cardTitle: "নামাজের নিষিদ্ধ ৩টি সময়",
    activeBadge: "নিষিদ্ধ সময় চলছে",
    locationBadge: "যশোর",
    heroAlert: (label: string, rangeBn: string, remainingBn: string) =>
      `${label} (${rangeBn}) · ${remainingBn}`,
    nextCaption: (label: string, rangeBn: string) =>
      `পরবর্তী নিষিদ্ধ সময়: ${label} (${rangeBn})`,
    ruleToggleShow: "নিয়ম জানুন",
    ruleToggleHide: "নিয়ম লুকান",
    disclaimer:
      "হাদীস অনুযায়ী এই ৩ সময়ে নফল ও আগের কাজা নামাজ নিষিদ্ধ; তবে সূর্যাস্তের আগে কেবল ঐ দিনের আসর বাকি থাকলে তা দ্রুত আদায় করা যাবে।",
  },

  extra: {
    quran: "কুরআন",
    hadith: "হাদীস",
    nafl: "নফল",
    naflSheetTitle: "নফল নামাজ",
    naflSheetCaption: "যেকোনো একটি করলেই +১ পয়েন্ট",
    naflSheetDone: "সম্পন্ন",
  },

  reader: {
    open: "পড়ুন",
    all: "সব সূরা ও দুআ",
    friday: "জুমার দিন",
  },

  myAmal: {
    emptyCaption: "দরূদ, ইস্তিগফার বা সদকার মতো নিজের আমল যোগ করুন।",
    add: "+ যোগ করুন",
  },

  note: {
    rowTitle: "আজকের নোট (ঐচ্ছিক)",
    endOfDayTitle: "আজকের মুহাসাবা",
    endOfDaySummary: (points: number, waqts: number) =>
      `আজ ${num(points)} পয়েন্ট · ${num(waqts)} ওয়াক্ত সম্পন্ন`,
    promptGood: "আজ কী ভালো হলো?",
    promptChange: "কাল কী বদলাতে চাই?",
    placeholder: "এখানে লিখুন...",
    saved: "সংরক্ষিত",
    saving: "সংরক্ষণ হচ্ছে...",
    duaArabic: "اللَّهُمَّ تَقَبَّلْ مِنَّا",
    duaBangla: "হে আল্লাহ, আমাদের নামাজগুলো কবুল করুন",
  },

  pastDay: {
    badge: "পূর্বের দিন",
    bannerTitle: "পূর্বের দিনের আমল",
    bannerCaption: "ভুলে যাওয়া নামাজ, অন্যান্য আমল বা নোট এখানে যোগ ও পরিবর্তন করতে পারবেন।",
    backToToday: "আজকে ফিরুন",
    desktopHeading: "পূর্বের দিনের আমল",
    summaryPoints: (points: number, max: number) => `${num(points)}/${num(max)} পয়েন্ট`,
  },

  sealed: {
    bannerTitle: "এই দিনের খাতা সীলকৃত",
    bannerCaption: "পরবর্তী ফজরের পর আর পরিবর্তন করা যায় না",
    editAttempt: "এই দিনের খাতা সীলকৃত, পরিবর্তন করা যাবে না।",
    summaryPoints: (points: number, max: number) => `${num(points)}/${num(max)} পয়েন্ট`,
  },

  newDay: {
    toast: "নতুন দিন শুরু হয়েছে (ফজর)।",
    button: "আজকের আমল দেখুন",
  },

  campaign: {
    strip: (name: string, day: number, total: number) =>
      `${name} · ${num(day)}তম দিন / ${num(total)}`,
  },

  errors: {
    offline: "ইন্টারনেট নেই। আপনার হিসাব এই ফোনে রাখা আছে, সংযোগ ফিরলে জমা হবে।",
    saveFailed: "সংরক্ষণ করা যায়নি।",
    retry: "আবার চেষ্টা করুন",
    timesUnavailable: "ওয়াক্তের সময় লোড হয়নি। আবার চেষ্টা করুন।",
  },
} as const;

export type Bn = typeof bn;
