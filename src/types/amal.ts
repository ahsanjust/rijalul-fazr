export type PrayerName = "fajr" | "dhuhr" | "asr" | "maghrib" | "isha";

export type PrayerStatus = "pending" | "ontime" | "late" | "qaza" | "excused";

export type Gender = "male" | "female";

export type UserRole = "member" | "admin";

export interface UserProfile {
  id: string;
  full_name: string;
  gender: Gender;
  role?: UserRole;
  fajr_goal_days: number;
  created_at?: string;
  updated_at?: string;
}

export interface AdminUserStat {
  id: string;
  full_name: string;
  gender: Gender;
  role: UserRole;
  fajr_goal_days: number;
  joined_at: string;
  todayCompletedCount: number;
  todayScore: number;
  todayStatuses: Record<PrayerName, PrayerStatus>;
  monthLoggedDays: number;
  monthFullDays: number;
  monthAverageScore: number;
  monthJamatCount: number;
  currentFajrStreak: number;
  bestFajrStreak: number;
  waqtCompletedCounts: Record<PrayerName, number>;
  waqtJamatCounts: Record<PrayerName, number>;
}

export interface AdminOverviewResponse {
  month: string;
  todayStr: string;
  totalUsers: number;
  maleCount: number;
  femaleCount: number;
  activeTodayCount: number;
  fajrDoneTodayCount: number;
  averageMonthScore: number;
  totalMonthFullDays: number;
  orgWaqtStats: WaqtProgressStat[];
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

  daily_score: number;
  note: string;
  updated_at?: string;
}

export interface WaqtProgressStat {
  key: PrayerName;
  labelBn: string;
  totalDays: number;
  completedDays: number;
  jamatDays: number;
  completionPercent: number;
  jamatPercent: number;
}

export interface MonthlyProgressAnalytics {
  month: string; // YYYY-MM
  monthlyAveragePercent: number;
  fullDaysCount: number; // days with 5/5 waqt completed
  currentFajrStreak: number;
  bestFajrStreak: number;
  loggedDaysCount: number;
  fajrGoalDays: number;
  days: Array<{
    date: string;
    completedCount: number; // 0..5
    score: number; // 0..100
    fajrDone: boolean;
  }>;
  waqtStats: WaqtProgressStat[];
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
    sunnahHintBn: "২ রাকাত সুন্নত + ৩ রাকাত বিতর",
  },
];

export const PRAYER_STATUS_LABELS: Record<
  PrayerStatus,
  { labelBn: string; points: number; pillClass: string }
> = {
  pending: {
    labelBn: "বাকি",
    points: 0,
    pillClass: "bg-stone-100 text-stone-600 border-stone-200",
  },
  ontime: {
    labelBn: "সময়মতো",
    points: 14,
    pillClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  late: {
    labelBn: "দেরিতে",
    points: 9,
    pillClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  qaza: {
    labelBn: "কাজা",
    points: 5,
    pillClass: "bg-orange-50 text-orange-800 border-orange-200",
  },
  excused: {
    labelBn: "ওজর",
    points: 12,
    pillClass: "bg-sky-50 text-sky-800 border-sky-200",
  },
};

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
    daily_score: 0,
    note: "",
  };
}
