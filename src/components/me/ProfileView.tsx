"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Award,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  CloudCheck,
  Flame,
  Loader2,
  Lock,
  LogOut,
  Palette,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  WifiOff,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { getCache, invalidatePrefix, setCache } from "@/lib/clientCache";
import {
  clearOfflineDailySnapshots,
  readOfflineDailySnapshot,
  readOfflineProfileSnapshot,
  saveOfflineProfileSnapshot,
} from "@/lib/offlineSnapshot";
import { toBanglaNumber } from "@/lib/scoring";
import { PersonalAmalsAndBackup } from "@/components/me/PersonalAmalsAndBackup";
import { ReminderSettingsCard } from "@/components/me/ReminderSettingsCard";
import { InstallAndGuideCard } from "@/components/InstallAppCard";
import { PasswordManagerCard } from "@/components/me/PasswordManagerCard";
import { DEFAULT_CAMPAIGN_DAYS } from "@/lib/campaign";
import type { ProfileLifetimeSummary } from "@/app/api/profile/route";
import type { Gender, UserProfile } from "@/types/amal";

const DEFAULT_GOAL = DEFAULT_CAMPAIGN_DAYS;

type MeTabId = "profile" | "amals" | "settings";

const ME_TABS: Array<{ id: MeTabId; label: string }> = [
  { id: "profile", label: "প্রোফাইল" },
  { id: "amals", label: "আমার আমল" },
  { id: "settings", label: "সেটিংস" },
];

type ThemePreference = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "rf_theme";
const THEME_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: "light", label: "লাইট" },
  { value: "dark", label: "ডার্ক" },
  { value: "system", label: "সিস্টেম" },
];

const themeListeners = new Set<() => void>();

function resolveTheme(preference: ThemePreference): "light" | "dark" {
  if (preference === "system") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  return preference;
}

function applyThemePreference(preference: ThemePreference): void {
  const resolved = resolveTheme(preference);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
}

function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Private mode can throw; fall back to the phone setting.
  }
  return "system";
}

function getServerThemePreference(): ThemePreference {
  return "system";
}

function subscribeToTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  const onMediaChange = () => {
    if (readThemePreference() === "system") applyThemePreference("system");
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== THEME_STORAGE_KEY) return;
    applyThemePreference(readThemePreference());
    listener();
  };

  media.addEventListener("change", onMediaChange);
  window.addEventListener("storage", onStorage);

  return () => {
    themeListeners.delete(listener);
    media.removeEventListener("change", onMediaChange);
    window.removeEventListener("storage", onStorage);
  };
}

function setThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Ignore storage failures; the theme still applies for this session.
  }
  applyThemePreference(preference);
  for (const listener of themeListeners) listener();
}

type LoadedProfile = Pick<
  UserProfile,
  "id" | "full_name" | "gender" | "gender_locked" | "fajr_goal_days" | "role"
>;

interface ProfileApiResponse {
  profile: UserProfile;
  email: string;
  summary?: ProfileLifetimeSummary;
}

const EMPTY_SUMMARY: ProfileLifetimeSummary = {
  totalLoggedDays: 0,
  totalPoints: 0,
  totalFullDays: 0,
  totalFajrDays: 0,
  bestFajrStreak: 0,
};

const PROFILE_CACHE_KEY = "profile";

function toLoadedProfile(profile: UserProfile): LoadedProfile {
  return {
    id: profile.id ?? "local",
    full_name: profile.full_name ?? "",
    gender: profile.gender === "female" ? "female" : "male",
    gender_locked: Boolean(profile.gender_locked),
    fajr_goal_days: Number(profile.fajr_goal_days) || DEFAULT_GOAL,
    role: profile.role === "admin" ? "admin" : "member",
  };
}

function ThemeSelectorCard({
  themePreference,
  onChange,
}: {
  themePreference: ThemePreference;
  onChange: (next: ThemePreference) => void;
}) {
  return (
    <section className="surface rounded-2xl p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
          <Palette className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="section-title">থিম</h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
            লাইট, ডার্ক অথবা ফোনের সেটিং অনুযায়ী থিম বেছে নিন।
          </p>
        </div>
      </div>
      <div className="segmented-rail mt-4 grid w-full grid-cols-3">
        {THEME_OPTIONS.map((option) => {
          const active = themePreference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.value)}
              className="segmented-tab"
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function ProfileFooter() {
  return (
    <footer className="border-t border-border/80 pt-5 pb-2 text-center text-[13px] text-muted">
      <p className="font-medium text-text">
        রিজালুল-ফজর · JUST Islamic Knowledge Seekers&apos; Society (JUST IKSS)
      </p>
      <div className="mt-1.5 flex flex-wrap items-center justify-center gap-3">
        <a
          href="https://www.facebook.com/JUST.IKSS"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-accent hover:underline"
        >
          JUST IKSS অফিসিয়াল ফেসবুক পেজ →
        </a>
      </div>
    </footer>
  );
}

export function ProfileView() {
  const router = useRouter();
  const themePreference = useSyncExternalStore(
    subscribeToTheme,
    readThemePreference,
    getServerThemePreference
  );

  const [boot] = useState(
    () => getCache<ProfileApiResponse>(PROFILE_CACHE_KEY)?.data ?? null
  );

  const [loading, setLoading] = useState(!boot);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  const [email, setEmail] = useState(boot?.email ?? "");
  const [savedProfile, setSavedProfile] = useState<LoadedProfile | null>(() =>
    boot ? toLoadedProfile(boot.profile) : null
  );

  const [fullName, setFullName] = useState(
    () => boot?.profile.full_name ?? ""
  );
  const [gender, setGender] = useState<Gender>(() =>
    boot?.profile.gender === "female" ? "female" : "male"
  );
  const [goalDays, setGoalDays] = useState(
    () => Number(boot?.profile.fajr_goal_days) || DEFAULT_GOAL
  );
  const [summary, setSummary] = useState<ProfileLifetimeSummary>(
    () => boot?.summary ?? EMPTY_SUMMARY
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [activeTab, setActiveTab] = useState<MeTabId>("profile");
  const [passwordAutoExpand, setPasswordAutoExpand] = useState(false);
  const [profileEditorOpen, setProfileEditorOpen] = useState(false);

  const hasProfileDataRef = useRef(Boolean(boot));
  const aliveRef = useRef(true);

  const applyProfileState = useCallback(
    (
      profile: UserProfile,
      nextEmail: string,
      nextSummary: ProfileLifetimeSummary
    ) => {
      hasProfileDataRef.current = true;
      setSavedProfile(toLoadedProfile(profile));
      setEmail(nextEmail);
      setFullName(profile.full_name ?? "");
      setGender(profile.gender === "female" ? "female" : "male");
      setGoalDays(Number(profile.fajr_goal_days) || DEFAULT_GOAL);
      setSummary(nextSummary);
      setLoadError(null);
      setLoading(false);
    },
    []
  );

  const hydrateFromOfflineStorage = useCallback((): boolean => {
    const profileSnap = readOfflineProfileSnapshot();
    if (profileSnap) {
      applyProfileState(
        profileSnap.profile,
        profileSnap.email,
        profileSnap.summary
      );
      return true;
    }

    // Even if the user never opened "আমি" while online, reuse the Today tab's
    // saved user metadata so the Me tab still opens cleanly offline.
    const dailySnap = readOfflineDailySnapshot();
    if (dailySnap && (dailySnap.userId || dailySnap.userName)) {
      const minimalProfile: UserProfile = {
        id: dailySnap.userId || "local",
        full_name: dailySnap.userName,
        gender: dailySnap.gender,
        gender_locked: false,
        fajr_goal_days: dailySnap.fajrGoalDays || DEFAULT_GOAL,
        role: "member",
        created_at: "",
        updated_at: "",
      };
      applyProfileState(minimalProfile, "", EMPTY_SUMMARY);
      return true;
    }

    return false;
  }, [applyProfileState]);

  const fetchProfileData = useCallback(async () => {
    const response = await fetch("/api/profile", { cache: "no-store" });
    const data = await response.json().catch(() => null);

    if (!response.ok || !data?.profile) {
      throw new Error(
        (data?.error as string | undefined) ?? "প্রোফাইল লোড করা যায়নি।"
      );
    }

    if (!aliveRef.current) return;

    const profile = data.profile as UserProfile;
    const nextEmail = typeof data.email === "string" ? data.email : "";
    const nextSummary =
      (data.summary as ProfileLifetimeSummary | undefined) ?? EMPTY_SUMMARY;
    applyProfileState(profile, nextEmail, nextSummary);
    setIsOfflineMode(false);
    setCache(PROFILE_CACHE_KEY, {
      profile,
      email: nextEmail,
      summary: nextSummary,
    });
    saveOfflineProfileSnapshot({
      profile,
      email: nextEmail,
      summary: nextSummary,
    });
  }, [applyProfileState]);

  const loadProfile = useCallback(async () => {
    setLoadError(null);
    try {
      await fetchProfileData();
    } catch (error) {
      if (!aliveRef.current) return;
      const hasFallback =
        hasProfileDataRef.current || hydrateFromOfflineStorage();
      if (hasFallback) {
        setIsOfflineMode(true);
        setLoadError(null);
      } else {
        const offlineNow =
          typeof navigator !== "undefined" && navigator.onLine === false;
        setIsOfflineMode(offlineNow);
        setLoadError(
          offlineNow || error instanceof TypeError
            ? "ইন্টারনেট সংযোগ নেই। প্রথমবার প্রোফাইল লোড করতে অনলাইনে এসে আবার চেষ্টা করুন।"
            : error instanceof Error
              ? error.message
              : "প্রোফাইল লোড করা যায়নি।"
        );
      }
    } finally {
      if (aliveRef.current) setLoading(false);
    }
  }, [fetchProfileData, hydrateFromOfflineStorage]);

  useEffect(() => {
    aliveRef.current = true;

    const syncFromHash = () => {
      const hash = window.location.hash;
      if (hash === "#password") {
        setActiveTab("settings");
        setPasswordAutoExpand(true);
        requestAnimationFrame(() => {
          document.getElementById("password")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      } else if (hash === "#custom-amals") {
        setActiveTab("amals");
        requestAnimationFrame(() => {
          document.getElementById("custom-amals")?.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      }
    };

    queueMicrotask(() => {
      if (!aliveRef.current) return;
      syncFromHash();
      const offlineNow =
        typeof navigator !== "undefined" && navigator.onLine === false;

      if (!hasProfileDataRef.current) {
        hydrateFromOfflineStorage();
      }

      if (offlineNow) {
        setIsOfflineMode(true);
        if (hasProfileDataRef.current) {
          setLoading(false);
        } else {
          setLoadError(
            "ইন্টারনেট সংযোগ নেই। প্রথমবার প্রোফাইল লোড করতে অনলাইনে এসে আবার চেষ্টা করুন।"
          );
          setLoading(false);
        }
      } else {
        void loadProfile();
      }
    });

    const handleOnline = () => {
      if (aliveRef.current) void loadProfile();
    };
    const handleOffline = () => {
      if (aliveRef.current) setIsOfflineMode(true);
    };

    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      aliveRef.current = false;
      window.removeEventListener("hashchange", syncFromHash);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [hydrateFromOfflineStorage, loadProfile]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2600);
    return () => clearTimeout(timer);
  }, [saved]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    setSaveError(null);
    setSaved(false);

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      setSaveError("নাম খালি রাখা যাবে না।");
      return;
    }

    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setIsOfflineMode(true);
      setSaveError(
        "ইন্টারনেট সংযোগ নেই। অনলাইনে এসে পরিবর্তন সংরক্ষণ করুন।"
      );
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: trimmedName,
          gender,
          fajr_goal_days: goalDays,
        }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || !data?.profile) {
        throw new Error(
          (data?.error as string | undefined) ?? "সংরক্ষণ করা যায়নি।"
        );
      }

      const profile = data.profile as UserProfile;
      setSavedProfile(toLoadedProfile(profile));
      setFullName(profile.full_name ?? trimmedName);
      setGoalDays(Number(profile.fajr_goal_days) || goalDays);
      setIsOfflineMode(false);
      setCache(PROFILE_CACHE_KEY, { profile, email, summary });
      saveOfflineProfileSnapshot({ profile, email, summary });
      setSaved(true);
    } catch (error) {
      setSaveError(
        error instanceof TypeError
          ? "ইন্টারনেট না থাকায় পরিবর্তন সংরক্ষণ করা যায়নি।"
          : error instanceof Error
            ? error.message
            : "সংরক্ষণ করা যায়নি।"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      const supabase = createClient();
      if (supabase) {
        await supabase.auth.signOut();
      }
      // Never let one account's cached data reach the next session.
      invalidatePrefix("");
      clearOfflineDailySnapshots();
    } finally {
      // Best-effort: drop cached authenticated HTML so this device cannot
      // cold-launch the previous user's dashboard offline.
      try {
        navigator.serviceWorker?.controller?.postMessage({
          type: "CLEAR_USER_CACHE",
        });
      } catch {
        // Messaging the service worker must never block logout.
      }
      try {
        await window.caches?.delete("rf-pages-v1");
      } catch {
        // Cache storage is unavailable in some browsers.
      }
      router.push("/login");
      router.refresh();
    }
  }

  const emailPrefix = email.includes("@") ? email.split("@")[0] : email;
  const displayName =
    savedProfile?.full_name.trim() || emailPrefix || "নামাজি বান্দা";
  const avatarInitial = Array.from(displayName.trim())[0] ?? "আ";
  const genderLabel =
    (savedProfile?.gender ?? gender) === "female" ? "মহিলা" : "পুরুষ";
  const currentGoalDays = savedProfile?.fajr_goal_days ?? goalDays;
  const dirty =
    fullName.trim() !== (savedProfile?.full_name ?? "").trim() ||
    gender !== savedProfile?.gender ||
    goalDays !== savedProfile?.fajr_goal_days;
  const isProfileEditorOpen = profileEditorOpen || dirty || Boolean(saveError);

  const badges = [
    {
      id: "start",
      title: "প্রথম ধাপ",
      reqLabel: "১+ দিন হিসাব",
      unlocked: summary.totalLoggedDays >= 1,
    },
    {
      id: "full_day",
      title: "পূর্ণ ৫ ওয়াক্ত",
      reqLabel: "১+ দিন (৫/৫)",
      unlocked: summary.totalFullDays >= 1,
    },
    {
      id: "fajr_3",
      title: "৩ দিন ফজর",
      reqLabel: "টানা ৩ দিন",
      unlocked: summary.bestFajrStreak >= 3,
    },
    {
      id: "fajr_7",
      title: "৭ দিন ফজর",
      reqLabel: "টানা ৭ দিন",
      unlocked: summary.bestFajrStreak >= 7,
    },
    {
      id: "fajr_14",
      title: "১৪ দিন ফজর",
      reqLabel: "টানা ১৪ দিন",
      unlocked: summary.bestFajrStreak >= 14,
    },
    {
      id: "fajr_campaign",
      title: "রিজালুল-ফজর",
      reqLabel: `টানা ${toBanglaNumber(currentGoalDays)} দিন`,
      unlocked: summary.bestFajrStreak >= currentGoalDays,
    },
  ];
  const unlockedCount = badges.filter((badge) => badge.unlocked).length;

  const lifetimeStats = [
    {
      label: "হিসাবের দিন",
      value: `${toBanglaNumber(summary.totalLoggedDays)} দিন`,
      icon: CalendarCheck,
      iconClass: "bg-success-bg text-success",
    },
    {
      label: "মোট পয়েন্ট",
      value: `${toBanglaNumber(summary.totalPoints)}`,
      icon: Sparkles,
      iconClass: "bg-accent-soft text-accent",
    },
    {
      label: "সেরা ফজর ধারা",
      value: `টানা ${toBanglaNumber(summary.bestFajrStreak)} দিন`,
      icon: Flame,
      iconClass: "bg-accent-soft text-accent",
    },
    {
      label: "ফজর লক্ষ্য",
      value: `${toBanglaNumber(currentGoalDays)} দিন`,
      icon: Target,
      iconClass: "bg-surface-2 text-muted",
    },
  ];

  return (
    <div className="px-4 pt-4 pb-12 sm:px-8 sm:pt-6">
      {loading ? (
        <div className="space-y-4" aria-label="প্রোফাইল লোড হচ্ছে">
          <div className="h-44 animate-pulse rounded-2xl bg-surface-muted" />
          <div className="h-11 animate-pulse rounded-full bg-surface-muted" />
          <div className="h-60 animate-pulse rounded-2xl bg-surface-muted" />
        </div>
      ) : loadError ? (
        <div className="space-y-5">
          <header className="surface rounded-2xl p-5 sm:p-6">
            <p className="eyebrow">
              <span className="eyebrow-rule" aria-hidden="true" />
              <span>আমার অ্যাকাউন্ট</span>
            </p>
            <h1 className="page-title mt-1">প্রোফাইল</h1>
          </header>

          <div className="notice notice-warning flex flex-wrap items-center justify-between gap-4 rounded-2xl">
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-text">
                অ্যাকাউন্ট তথ্য লোড করা যায়নি
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {loadError}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadProfile();
              }}
              className="button button-primary shrink-0"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              আবার চেষ্টা করুন
            </button>
          </div>

          <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
            <div className="space-y-4">
              <ThemeSelectorCard
                themePreference={themePreference}
                onChange={setThemePreference}
              />
              <InstallAndGuideCard />
            </div>
            <PersonalAmalsAndBackup userId="local" />
          </div>

          <ProfileFooter />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Compact Profile Hero Card */}
          <section
            className="surface rounded-2xl p-5 sm:p-6"
            aria-label="প্রোফাইল ও লাইফটাইম সারসংক্ষেপ"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3.5">
                <div
                  aria-hidden="true"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-accent-line bg-accent-soft text-xl font-bold text-accent"
                >
                  {avatarInitial}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center rounded-full bg-accent-soft px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                      {genderLabel}
                    </span>
                    {savedProfile?.role === "admin" && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-accent-line bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        অ্যাডমিন
                      </span>
                    )}
                  </div>
                  <h1 className="mt-1 truncate text-xl font-bold tracking-tight text-text sm:text-2xl">
                    {displayName}
                  </h1>
                  <p className="truncate text-[13px] text-muted">
                    {email || (isOfflineMode ? "অফলাইন মোড" : "ইমেইল নেই")}
                  </p>
                </div>
              </div>

              {savedProfile?.role === "admin" && (
                <Link
                  href="/admin"
                  className="action-pill shrink-0 border-accent-line bg-accent-soft font-semibold text-accent hover:opacity-90"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>অ্যাডমিন প্যানেল</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-2.5 border-t border-border/70 pt-4 sm:grid-cols-4">
              {lifetimeStats.map((stat) => {
                const StatIcon = stat.icon;
                return (
                  <div
                    key={stat.label}
                    className="rounded-xl border border-border/75 bg-surface-2/55 p-3"
                  >
                    <dt className="flex items-center gap-1.5 text-[12px] font-medium text-text-3">
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md ${stat.iconClass}`}
                      >
                        <StatIcon className="h-3 w-3" aria-hidden="true" />
                      </span>
                      <span className="truncate">{stat.label}</span>
                    </dt>
                    <dd className="mt-1.5 text-base font-semibold tabular-nums text-text sm:text-lg">
                      {stat.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>

          {isOfflineMode && (
            <div
              role="status"
              className="notice notice-warning flex flex-wrap items-center justify-between gap-3 rounded-2xl"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <WifiOff
                  className="h-4 w-4 shrink-0 text-warning"
                  aria-hidden="true"
                />
                <p className="text-sm text-text">
                  অফলাইন মোডে আছেন — সর্বশেষ সংরক্ষিত প্রোফাইল দেখানো হচ্ছে। তথ্য
                  পরিবর্তন করতে ইন্টারনেট প্রয়োজন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => void loadProfile()}
                className="action-pill shrink-0"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                রিফ্রেশ করুন
              </button>
            </div>
          )}

          {/* 3 Clean Tabs */}
          <div
            className="segmented-rail grid w-full grid-cols-3"
            role="group"
            aria-label="প্রোফাইল ও সেটিংস বিভাগ"
          >
            {ME_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="segmented-tab min-h-10 px-2 text-[12px] whitespace-nowrap sm:text-[13px]"
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === "profile" && (
            <div className="space-y-4">
              {/* Milestones & Badges Grid */}
              <section className="surface rounded-2xl p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Award className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="section-title">অর্জন ও মাইলফলক</h2>
                      <p className="mt-0.5 text-[13px] text-muted">
                        ৫/৫ পূর্ণ দিন: {toBanglaNumber(summary.totalFullDays)} বার
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-accent-soft px-3 py-1 text-[12px] font-semibold tabular-nums text-accent">
                    {toBanglaNumber(unlockedCount)}/{toBanglaNumber(badges.length)} অর্জিত
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {badges.map((badge) => (
                    <div
                      key={badge.id}
                      className={`flex flex-col justify-between gap-2.5 rounded-xl border p-3.5 transition-colors ${
                        badge.unlocked
                          ? "border-accent-line bg-accent-soft/45"
                          : "border-border/80 bg-surface-2/40 opacity-75"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                            badge.unlocked
                              ? "border-accent bg-accent text-accent-ink"
                              : "border-border bg-surface text-text-3"
                          }`}
                        >
                          {badge.unlocked ? (
                            <Award className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            badge.unlocked
                              ? "bg-accent-soft text-accent"
                              : "bg-surface text-text-3"
                          }`}
                        >
                          {badge.unlocked ? "অর্জিত ✓" : "বাকি"}
                        </span>
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-text">
                          {badge.title}
                        </p>
                        <p className="mt-0.5 text-[12px] text-text-3">
                          {badge.reqLabel}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Collapsible Personal Info Card */}
              <section className="surface rounded-2xl p-5 sm:p-6">
                <button
                  type="button"
                  aria-expanded={isProfileEditorOpen}
                  onClick={() => setProfileEditorOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-3 text-left"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <UserRound className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="section-title">আমার তথ্য</h2>
                        {saved && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                            সংরক্ষিত
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[13px] text-muted">
                        {displayName} · {genderLabel}
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[12px] font-medium text-muted">
                    <span>{isProfileEditorOpen ? "বন্ধ করুন" : "সম্পাদনা"}</span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-200 ${
                        isProfileEditorOpen ? "rotate-180 text-accent" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </span>
                </button>

                {isProfileEditorOpen && (
                  <form
                    onSubmit={handleSave}
                    className="mt-4 space-y-5 border-t border-border/70 pt-4"
                  >
                    <div>
                      <label
                        htmlFor="full-name"
                        className="mb-1.5 block text-sm font-medium text-text"
                      >
                        নাম
                      </label>
                      <div className="relative">
                        <UserRound
                          className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-muted"
                          aria-hidden="true"
                        />
                        <input
                          id="full-name"
                          type="text"
                          value={fullName}
                          onChange={(event) => {
                            setFullName(event.target.value);
                            setSaved(false);
                          }}
                          maxLength={80}
                          placeholder="যেমন: আহসান হাবিব"
                          className="rf-input py-2.5 pl-10 pr-4"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="block text-sm font-medium text-text">
                          লিঙ্গ
                        </span>
                        {savedProfile?.gender_locked ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-warning/35 bg-warning-bg px-2.5 py-0.5 text-[12px] font-semibold text-warning">
                            <Lock className="h-3 w-3" aria-hidden="true" />
                            পরিবর্তন লক করা
                          </span>
                        ) : (
                          <span className="text-[12px] font-medium text-muted">
                            একবারই পরিবর্তন করা যাবে
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        {(
                          [
                            { value: "male" as Gender, label: "পুরুষ" },
                            { value: "female" as Gender, label: "মহিলা" },
                          ] as const
                        ).map((option) => {
                          const isLocked = Boolean(savedProfile?.gender_locked);
                          return (
                            <button
                              key={option.value}
                              type="button"
                              disabled={isLocked}
                              onClick={() => {
                                if (isLocked) return;
                                setGender(option.value);
                                setSaved(false);
                              }}
                              className={`min-h-11 rounded-xl border py-2.5 text-sm font-semibold transition-colors ${
                                isLocked
                                  ? "cursor-not-allowed opacity-70"
                                  : "active:scale-[0.98]"
                              } ${
                                gender === option.value
                                  ? "border-accent bg-accent-soft text-accent"
                                  : "border-border bg-surface-2 text-muted hover:text-text"
                              }`}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </div>
                      <p className="mt-2 text-[13px] leading-relaxed text-muted">
                        {savedProfile?.gender_locked
                          ? "লিঙ্গ একবার পরিবর্তনের পর স্থায়ীভাবে লক করা হয়েছে। প্রয়োজনে অ্যাডমিনের সাথে যোগাযোগ করুন।"
                          : gender !== savedProfile?.gender
                            ? "সতর্কতা: সংরক্ষণ করলে লিঙ্গ স্থায়ীভাবে লক হয়ে যাবে এবং পরবর্তীতে আর পরিবর্তন করা যাবে না।"
                            : "‘পুরুষ’ নির্বাচন করলে প্রতিটি ওয়াক্তে জামাতে আদায়ের অপশন দেখাবে; ‘মহিলা’ নির্বাচন করলে ওজর অপশন পাওয়া যাবে।"}
                      </p>
                    </div>

                    {saveError && (
                      <p role="alert" className="notice notice-error">
                        {saveError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={saving || !dirty}
                      className={`button w-full ${
                        saved ? "button-secondary text-accent" : "button-primary"
                      }`}
                    >
                      {saving ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          সংরক্ষণ হচ্ছে...
                        </>
                      ) : saved ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          সংরক্ষিত ✓
                        </>
                      ) : (
                        "সংরক্ষণ করুন"
                      )}
                    </button>
                  </form>
                )}
              </section>
            </div>
          )}

          {activeTab === "amals" && (
            <PersonalAmalsAndBackup
              userId={savedProfile?.id ?? "local"}
              userName={displayName}
            />
          )}

          {activeTab === "settings" && (
            <div className="space-y-4">
              <ThemeSelectorCard
                themePreference={themePreference}
                onChange={setThemePreference}
              />

              <ReminderSettingsCard />

              <PasswordManagerCard autoExpand={passwordAutoExpand} />

              <InstallAndGuideCard />

              <section className="surface rounded-2xl p-5 sm:p-6">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <CloudCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="section-title">অ্যাকাউন্ট</h2>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted">
                      আপনার সব নামাজ ও আমলের হিসাব আপনার অ্যাকাউন্টে নিরাপদে সংরক্ষিত থাকে। যেকোনো ডিভাইস থেকে লগইন করলেই সেগুলো ফিরে পাবেন।
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={loggingOut}
                  className="button button-danger mt-4 w-full"
                >
                  {loggingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                  )}
                  {loggingOut ? "লগআউট হচ্ছে..." : "লগআউট করুন"}
                </button>
              </section>
            </div>
          )}

          <ProfileFooter />
        </div>
      )}
    </div>
  );
}
