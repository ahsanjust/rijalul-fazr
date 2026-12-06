export type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export type PrayerStatus = "pending" | "ontime" | "late" | "qaza" | "excused";

export type Gender = "male" | "female";

export type UserRole = "member" | "admin";

export interface UserProfile {
  id: string;
  full_name: string;
  gender: Gender;
  name_locked?: boolean;
  email_locked?: boolean;
  gender_locked?: boolean;
  role?: UserRole;
  fajr_goal_days: number;
  created_at?: string;
  updated_at?: string;
}

export type ExtraAmalKey = "quran_recitation" | "hadith_reading" | "nafl_prayer";

export const MAX_DAILY_POINTS = 46;
export const FAJR_MAX_POINTS = 20;
export const OTHER_WAQT_MAX_POINTS = 5;
export const ISHA_MAX_POINTS = 6;
export const WITR_POINTS = 1;
export const SALAH_MAX_POINTS = 41;
export const EXTRA_AMALS_MAX_POINTS = 5;

export interface AdminUserDayLog {
  date: string;
  points: number;
  score: number;
  completedCount: number;
  statuses: Record<PrayerName, PrayerStatus>;
  extras: Record<ExtraAmalKey, boolean>;
  witrDone: boolean;
  note: string;
}

export interface AdminUserStat {
  id: string;
  full_name: string;
  email: string;
  authProvider: string;
  lastSignInAt: string | null;
  lastLogDate: string | null;
  gender: Gender;
  role: UserRole;
  fajr_goal_days: number;
  joined_at: string;
  todayCompletedCount: number;
  todayPoints: number;
  todayScore: number; // 0..100 percentage of 46 pts
  todayStatuses: Record<PrayerName, PrayerStatus>;
  todayWaqtPoints: Record<PrayerName, number>;
  todayExtras: Record<ExtraAmalKey, boolean>;
  todayWitrDone: boolean;
  todayNote: string;
  monthLoggedDays: number;
  monthFullDays: number;
  monthTotalPoints: number;
  monthAveragePoints: number;
  monthAverageScore: number; // 0..100 percentage of 46 pts
  monthJamatCount: number;
  monthWitrCount: number;
  monthExtraCounts: Record<ExtraAmalKey, number>;
  currentFajrStreak: number;
  bestFajrStreak: number;
  waqtCompletedCounts: Record<PrayerName, number>;
  waqtJamatCounts: Record<PrayerName, number>;
  recentLogs: AdminUserDayLog[];
}

export interface CategoryProgressStat {
  key: string;
  labelBn: string;
  subtitleBn: string;
  averagePoints?: number;
  maxPoints?: number;
  completedDays: number;
  totalDays: number;
  percent: number;
}

export interface AdminOverviewResponse {
  month: string;
  todayStr: string;
  totalUsers: number;
  maleCount: number;
  femaleCount: number;
  activeTodayCount: number;
  fajrDoneTodayCount: number;
  averageMonthPoints: number;
  averageMonthScore: number;
  totalMonthFullDays: number;
  orgWaqtStats: WaqtProgressStat[];
  orgExtraStats: CategoryProgressStat[];
  users: AdminUserStat[];
}

export interface DailyPrayerLog {
  id?: string;
  user_id?: string;
  log_date: string; // YYYY-MM-DD

  fajr_status: PrayerStatus;
  fajr_sunnah: boolean;
  fajr_jamat: boolean;

  dhuhr_status: PrayerStatus;
  dhuhr_sunnah: boolean;
  dhuhr_jamat: boolean;

  asr_status: PrayerStatus;
  asr_sunnah: boolean;
  asr_jamat: boolean;

  maghrib_status: PrayerStatus;
  maghrib_sunnah: boolean;
  maghrib_jamat: boolean;

  isha_status: PrayerStatus;
  isha_sunnah: boolean;
  isha_jamat: boolean;

  quran_recitation: boolean;
  hadith_reading: boolean;
  nafl_prayer: boolean;
  nafl_details: NaflDetailsMap;
  witr_done: boolean;

  daily_points: number; // 0..46
  daily_score: number; // 0..100 percentage
  note: string;
  updated_at?: string;
}

export type NaflDetailKey =
  | "tahajjud"
  | "ishraq"
  | "chasht"
  | "awwabin"
  | "tahiyyatul_wudu";

export type NaflDetailsMap = Partial<Record<NaflDetailKey, boolean>>;

export interface NaflSubitemMeta {
  key: NaflDetailKey;
  labelBn: string;
  hintBn: string;
}

export const NAFL_SUBITEMS: NaflSubitemMeta[] = [
  {
    key: "tahajjud",
    labelBn: "তাহাজ্জুদ",
    hintBn: "শেষ রাতের কিয়ামুল লাইল (২–৮ রাকাত)",
  },
  {
    key: "ishraq",
    labelBn: "ইশরাক",
    hintBn: "সূর্যোদয়ের পর ২–৪ রাকাত",
  },
  {
    key: "chasht",
    labelBn: "চাশত (দুহা)",
    hintBn: "বেলা বাড়ার পর ২–৮ রাকাত",
  },
  {
    key: "awwabin",
    labelBn: "আওয়াবীন",
    hintBn: "মাগরিবের পর ৬ রাকাত",
  },
  {
    key: "tahiyyatul_wudu",
    labelBn: "তাহিয়্যাতুল ওযু",
    hintBn: "ওযুর পর ২ রাকাত নফল",
  },
];

export interface WaqtProgressStat {
  key: PrayerName;
  labelBn: string;
  totalDays: number;
  completedDays: number;
  jamatDays: number;
  ontimeDays?: number;
  completionPercent: number;
  jamatPercent: number;
  ontimePercent?: number;
}

export interface MonthlyProgressAnalytics {
  month: string; // YYYY-MM
  gender?: Gender;
  monthlyAveragePoints: number;
  monthlyAveragePercent: number;
  monthlyTotalPoints?: number;
  monthlyQazaCount?: number;
  fullDaysCount: number; // days with 5/5 waqt completed
  currentFajrStreak: number;
  bestFajrStreak: number;
  loggedDaysCount: number;
  fajrGoalDays: number;
  days: Array<{
    date: string;
    completedCount: number; // 0..5
    points: number; // 0..45
    score: number; // 0..100
    fajrDone: boolean;
  }>;
  recentSevenDays?: Array<{
    date: string;
    completedCount: number; // 0..5
    points: number; // 0..45
    score: number; // 0..100
    fajrDone: boolean;
  }>;
  waqtStats: WaqtProgressStat[];
  categoryStats: CategoryProgressStat[];
}

export interface PrayerMeta {
  key: PrayerName;
  labelBn: string;
  fardRakatBn: string;
  timeHintBn: string;
  sunnahHintBn: string;
  isCampaignFocus?: boolean;
}

export const PRAYER_METADATA: PrayerMeta[] = [
  {
    key: "fajr",
    labelBn: "ফজর",
    fardRakatBn: "২ রাকাত ফরজ",
    timeHintBn: "সুবহে সাদিক থেকে সূর্যোদয়",
    sunnahHintBn: "২ রাকাত সুন্নাতে মুয়াক্কাদা (ফরজের আগে)",
    isCampaignFocus: true,
  },
  {
    key: "dhuhr",
    labelBn: "যোহর",
    fardRakatBn: "৪ রাকাত ফরজ",
    timeHintBn: "সূর্য হেলে পড়ার পর",
    sunnahHintBn: "৪ + ২ রাকাত সুন্নাতে মুয়াক্কাদা",
  },
  {
    key: "asr",
    labelBn: "আসর",
    fardRakatBn: "৪ রাকাত ফরজ",
    timeHintBn: "বিকেল",
    sunnahHintBn: "৪ রাকাত সুন্নাতে গায়রে মুয়াক্কাদা",
  },
  {
    key: "maghrib",
    labelBn: "মাগরিব",
    fardRakatBn: "৩ রাকাত ফরজ",
    timeHintBn: "সূর্যাস্তের পর",
    sunnahHintBn: "২ রাকাত সুন্নাতে মুয়াক্কাদা (ফরজের পর)",
  },
  {
    key: "isha",
    labelBn: "এশা",
    fardRakatBn: "৪ রাকাত ফরজ",
    timeHintBn: "রাত",
    sunnahHintBn: "২ রাকাত সুন্নাতে মুয়াক্কাদা (ফরজের পর)",
  },
];

export interface ExtraAmalMeta {
  key: ExtraAmalKey;
  labelBn: string;
  hintBn: string;
  points: number;
}

export const EXTRA_AMAL_METADATA: ExtraAmalMeta[] = [
  {
    key: "quran_recitation",
    labelBn: "কুরআন তিলাওয়াত",
    hintBn: "প্রতিদিন নিয়মিত কুরআন তিলাওয়াত করা (সম্ভব হলে অর্থসহ)",
    points: 2,
  },
  {
    key: "hadith_reading",
    labelBn: "হাদীস পাঠ",
    hintBn: "কমপক্ষে একটি হাদীস ও তার শিক্ষা পড়া",
    points: 2,
  },
  {
    key: "nafl_prayer",
    labelBn: "নফল নামাজ",
    hintBn: "তাহাজ্জুদ, ইশরাক, চাশত বা আওয়াবীন",
    points: 1,
  },
];

export const PRAYER_STATUS_LABELS: Record<
  PrayerStatus,
  { labelBn: string; pillClass: string }
> = {
  pending: {
    labelBn: "বাকি",
    pillClass: "bg-stone-100 text-stone-600 border-stone-200",
  },
  ontime: {
    labelBn: "সময়মতো",
    pillClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  late: {
    labelBn: "সময়মতো",
    pillClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  qaza: {
    labelBn: "কাজা",
    pillClass: "bg-orange-50 text-orange-800 border-orange-200",
  },
  excused: {
    labelBn: "ওজর",
    pillClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
};

export type NotificationKind = "info" | "campaign" | "reminder" | "urgent";

export interface CampaignSettings {
  campaignDays: number;
  campaignTitle: string;
  announcementText: string;
  startDate: string | null;
  updatedAt: string | null;
  tableReady?: boolean;
}

export interface AppNotification {
  id: string;
  recipientId: string | null;
  title: string;
  message: string;
  kind: NotificationKind;
  createdAt: string;
  isRead: boolean;
}

export interface AdminNotificationRecord {
  id: string;
  recipientId: string | null;
  recipientName: string;
  title: string;
  message: string;
  kind: NotificationKind;
  createdAt: string;
}

export function createEmptyPrayerLog(dateStr: string): DailyPrayerLog {
  return {
    log_date: dateStr,
    fajr_status: "pending",
    fajr_sunnah: false,
    fajr_jamat: false,
    dhuhr_status: "pending",
    dhuhr_sunnah: false,
    dhuhr_jamat: false,
    asr_status: "pending",
    asr_sunnah: false,
    asr_jamat: false,
    maghrib_status: "pending",
    maghrib_sunnah: false,
    maghrib_jamat: false,
    isha_status: "pending",
    isha_sunnah: false,
    isha_jamat: false,
    quran_recitation: false,
    hadith_reading: false,
    nafl_prayer: false,
    nafl_details: {},
    witr_done: false,
    daily_points: 0,
    daily_score: 0,
    note: "",
  };
}
